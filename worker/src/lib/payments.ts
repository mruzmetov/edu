import { priceOf } from './access'

/** To'lov usullari (jurnal uchun; onlayn to'lov yo'q, pulni operator qabul qiladi) */
export const PAYMENT_METHODS = ['cash', 'card', 'click', 'payme', 'other'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

const MAX_AMOUNT = 1_000_000_000

function cleanAmount(v: unknown, fallback: number): number {
  if (v === undefined || v === null || v === '') return fallback
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? Math.min(Math.trunc(n), MAX_AMOUNT) : fallback
}

const cleanNote = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 500) : null)

export interface GrantInput {
  userId: number
  courseId: number
  /** Berilmasa kurs narxi yoziladi */
  amount?: unknown
  method?: unknown
  note?: unknown
  /** Kirishni ochgan admin */
  by: number
}

/**
 * Kursga kirishni ochadi va jurnalga yozadi. Kirishning o'zi enrollments jadvalida.
 * Kurs yoki foydalanuvchi topilmasa null qaytadi. Kirish allaqachon ochiq bo'lsa, ikkinchi jurnal yozuvi qo'shilmaydi.
 */
export async function grantAccess(db: D1Database, p: GrantInput): Promise<{ granted: boolean; courseTitle: string } | null> {
  if (!Number.isInteger(p.userId) || !Number.isInteger(p.courseId)) return null
  const [user, course] = await Promise.all([
    db.prepare(`SELECT id FROM users WHERE id = ?1`).bind(p.userId).first<{ id: number }>(),
    db.prepare(`SELECT id, title_uz, price FROM courses WHERE id = ?1`).bind(p.courseId).first<{ id: number; title_uz: string; price: number | null }>(),
  ])
  if (!user || !course) return null

  const res = await db.prepare(`INSERT OR IGNORE INTO enrollments (user_id, course_id) VALUES (?1, ?2)`).bind(p.userId, p.courseId).run()
  const active = await db
    .prepare(`SELECT id FROM course_payments WHERE user_id = ?1 AND course_id = ?2 AND revoked_at IS NULL LIMIT 1`)
    .bind(p.userId, p.courseId)
    .first()
  if (!active) {
    const method = PAYMENT_METHODS.includes(p.method as PaymentMethod) ? (p.method as PaymentMethod) : 'other'
    await db
      .prepare(`INSERT INTO course_payments (user_id, course_id, course_title, amount, method, note, granted_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`)
      .bind(p.userId, p.courseId, course.title_uz, cleanAmount(p.amount, priceOf(course)), method, cleanNote(p.note), p.by)
      .run()
  }
  return { granted: res.meta.changes > 0, courseTitle: course.title_uz }
}

/** Kirishni yopadi (masalan pul qaytarilganda): yozilish o'chadi, jurnaldagi faol yozuv "yopilgan" deb belgilanadi */
export async function revokeAccess(db: D1Database, p: { userId: number; courseId: number; note?: unknown; by: number }): Promise<boolean> {
  const res = await db.prepare(`DELETE FROM enrollments WHERE user_id = ?1 AND course_id = ?2`).bind(p.userId, p.courseId).run()
  await db
    .prepare(`UPDATE course_payments SET revoked_at = ?3, revoked_by = ?4, revoke_note = ?5 WHERE user_id = ?1 AND course_id = ?2 AND revoked_at IS NULL`)
    .bind(p.userId, p.courseId, new Date().toISOString(), p.by, cleanNote(p.note))
    .run()
  return res.meta.changes > 0
}

/** Foydalanuvchining kurslari (kirishi ochiqlar) va to'lovlar tarixi: admin kartasi uchun */
export async function userAccess(db: D1Database, userId: number) {
  const [{ results: courses }, { results: history }] = await Promise.all([
    db
      .prepare(
        `SELECT c.id, c.title_uz AS title, c.price, c.is_published, e.created_at AS enrolled_at
         FROM enrollments e JOIN courses c ON c.id = e.course_id WHERE e.user_id = ?1 ORDER BY e.created_at DESC`,
      )
      .bind(userId)
      .all<Record<string, unknown>>(),
    db
      .prepare(
        `SELECT p.id, p.course_id, p.course_title, p.amount, p.method, p.note, p.created_at, p.revoked_at, p.revoke_note,
                TRIM(COALESCE(g.first_name, '') || ' ' || COALESCE(g.last_name, '')) AS granted_by,
                TRIM(COALESCE(r.first_name, '') || ' ' || COALESCE(r.last_name, '')) AS revoked_by
         FROM course_payments p LEFT JOIN users g ON g.id = p.granted_by LEFT JOIN users r ON r.id = p.revoked_by
         WHERE p.user_id = ?1 ORDER BY p.id DESC LIMIT 100`,
      )
      .bind(userId)
      .all<Record<string, unknown>>(),
  ])
  return {
    courses: courses.map((c) => ({ id: c.id, title: c.title, price: priceOf(c), published: !!c.is_published, enrolledAt: c.enrolled_at })),
    history: history.map((h) => ({
      id: h.id,
      courseId: h.course_id,
      courseTitle: h.course_title,
      amount: h.amount,
      method: h.method,
      note: h.note,
      createdAt: h.created_at,
      grantedBy: h.granted_by || null,
      revokedAt: h.revoked_at,
      revokedBy: h.revoked_by || null,
      revokeNote: h.revoke_note,
    })),
  }
}
