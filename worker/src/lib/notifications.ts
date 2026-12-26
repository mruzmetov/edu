import type { SessionUser } from './session'
import type { Locale } from '../../../shared/types'
import { localized } from './locale'

/**
 * Bildirishnomalar alohida jadvalda saqlanmaydi: har so'rovda mavjud ma'lumotdan yig'iladi.
 * "O'qilgan" holati bitta vaqt belgisi bilan yuritiladi (users.notifications_seen_at):
 * undan keyin paydo bo'lgan yozuvlar o'qilmagan hisoblanadi.
 */
export type NotificationKind =
  | 'event'
  | 'deadline'
  | 'new_lab'
  | 'certificate'
  | 'course_approved'
  | 'new_students'
  | 'courses_pending'
  /** Admin: e'lon qilingan kursga qo'shilgan, tasdiq kutayotgan darslar */
  | 'labs_pending'
  /** O'qituvchi: kursi yoki darsi izoh bilan qaytarildi (body = izoh) */
  | 'course_returned'
  | 'lab_returned'
  /** O'qituvchi: tekshiruvga yuborgan darsi tasdiqlandi */
  | 'lab_approved'
  /** Admin yozgan e'lon: title va body to'liq ko'rsatiladi, havolasi yo'q */
  | 'announcement'
  /** Tavsiya: boshlangan kursda bir necha kundan beri dars o'tilmagan */
  | 'continue'
  /** Tavsiya: kurs tugatilgan, sertifikat hali olinmagan */
  | 'certificate_ready'
  /** Admin: chatda javob kutayotgan suhbatlar */
  | 'chat_waiting'

export interface NotificationItem {
  id: string
  kind: NotificationKind
  /** Tadbir, dars yoki kurs nomi (courses_pending da bo'sh) */
  title: string
  /** Dars qaysi kursga tegishli (new_lab, deadline, continue) */
  course?: string
  /** E'lon matni */
  body?: string
  count?: number
  /** Tadbir boshlanishi yoki topshirish muddati (ISO) */
  when?: string
  allDay?: boolean
  /** Bildirishnoma paydo bo'lgan vaqt (ISO): tartib va "o'qilmagan" shu bo'yicha */
  at: string
  href: string
  unread: boolean
}

const DAY = 86_400_000
/** Oldinga qaraladigan muddat: shu kunlar ichidagi tadbir va muddatlar ko'rsatiladi */
export const UPCOMING_DAYS = 7
const NEW_LAB_DAYS = 14
const RECENT_DAYS = 30
/** Kursda shuncha kun dars o'tilmasa "davom eting" tavsiyasi chiqadi */
export const IDLE_DAYS = 3
export const MAX_ITEMS = 20

/** Bazadagi "YYYY-MM-DD HH:MM:SS" (UTC) yoki ISO qiymatni ISO ga keltiradi */
export function toIso(value: unknown): string {
  const s = String(value ?? '')
  if (!s) return ''
  const iso = s.includes('T') ? s : `${s.replace(' ', 'T')}Z`
  const t = Date.parse(iso)
  return Number.isNaN(t) ? '' : new Date(t).toISOString()
}

/** SQLite datetime('now') formatidagi vaqt (created_at ustunlari bilan solishtirish uchun) */
const sqlTime = (d: Date) => d.toISOString().slice(0, 19).replace('T', ' ')

/** Ikki ISO vaqtdan kechrog'i */
const later = (a: string, b: string) => (a > b ? a : b)

type Row = Record<string, unknown>
type Draft = Omit<NotificationItem, 'unread'>

/** Foydalanuvchi ko'ra oladigan tadbirlar (kalendar bilan bir xil qoida) */
function eventScope(user: SessionUser): string {
  // Admin hammasini ko'radi. ?3 baribir ishlatiladi: bog'langan parametrlar soni so'rovdagi o'rinlarga teng bo'lishi shart
  if (user.role === 'admin') return '?3 IS NOT NULL'
  if (user.role === 'teacher') {
    return `(e.audience IN ('all', 'teachers') OR e.created_by = ?3 OR (e.audience = 'course' AND e.course_id IN (SELECT id FROM courses WHERE teacher_id = ?3)))`
  }
  return `(e.audience IN ('all', 'students') OR (e.audience = 'course' AND e.course_id IN (SELECT course_id FROM enrollments WHERE user_id = ?3)))`
}

export async function loadNotifications(db: D1Database, user: SessionUser, locale: Locale, now = new Date()): Promise<{ items: NotificationItem[]; unread: number; seenAt: string | null }> {
  const nowIso = now.toISOString()
  const soonIso = new Date(now.getTime() + UPCOMING_DAYS * DAY).toISOString()
  const weekAgoSql = sqlTime(new Date(now.getTime() - 7 * DAY))
  const newLabSql = sqlTime(new Date(now.getTime() - NEW_LAB_DAYS * DAY))
  const recentSql = sqlTime(new Date(now.getTime() - RECENT_DAYS * DAY))
  const recentIso = new Date(now.getTime() - RECENT_DAYS * DAY).toISOString()
  const all = <T = Row>(sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).all<T>().then((r) => r.results)
  const drafts: Draft[] = []
  const name = (row: Row) => localized(row, 'title', locale) ?? ''

  // 1) Yaqin 7 kundagi tadbirlar
  const events = await all(
    `SELECT e.id, e.title, e.starts_at, e.all_day, e.created_at FROM events e
     WHERE e.starts_at >= ?1 AND e.starts_at < ?2 AND ${eventScope(user)} ORDER BY e.starts_at LIMIT 30`,
    nowIso,
    soonIso,
    user.id,
  )
  for (const e of events) {
    const starts = toIso(e.starts_at)
    drafts.push({
      id: `event:${e.id}`,
      kind: 'event',
      title: String(e.title),
      when: starts,
      allDay: !!e.all_day,
      // Tadbir 7 kunlik oynaga kirgan payt yoki (kech yaratilgan bo'lsa) yaratilgan payt
      at: later(new Date(Date.parse(starts) - UPCOMING_DAYS * DAY).toISOString(), toIso(e.created_at)),
      href: '/kalendar',
    })
  }

  // 2) O'zi yozilgan kurslar: topshirilmagan darslarning yaqin muddati va yangi qo'shilgan darslar
  const [deadlines, newLabs, certs] = await Promise.all([
    all(
      `SELECT l.id, l.title_uz, l.title_ru, l.due_at, l.created_at, c.title_uz AS c_title_uz, c.title_ru AS c_title_ru
       FROM labs l JOIN courses c ON c.id = l.course_id JOIN enrollments en ON en.course_id = c.id AND en.user_id = ?3
       LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?3
       WHERE l.is_published = 1 AND c.is_published = 1 AND l.due_at >= ?1 AND l.due_at < ?2 AND p.test_passed_at IS NULL
       ORDER BY l.due_at LIMIT 30`,
      nowIso,
      soonIso,
      user.id,
    ),
    all(
      `SELECT l.id, l.title_uz, l.title_ru, l.created_at, c.title_uz AS c_title_uz, c.title_ru AS c_title_ru
       FROM labs l JOIN courses c ON c.id = l.course_id JOIN enrollments en ON en.course_id = c.id AND en.user_id = ?2
       LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?2
       WHERE l.is_published = 1 AND c.is_published = 1 AND l.created_at >= ?1 AND l.created_at > en.created_at AND p.test_passed_at IS NULL
       ORDER BY l.created_at DESC LIMIT 30`,
      newLabSql,
      user.id,
    ),
    all(
      `SELECT code, course_title_uz, course_title_ru, issued_at FROM certificates
       WHERE user_id = ?1 AND revoked_at IS NULL AND issued_at >= ?2 ORDER BY issued_at DESC LIMIT 10`,
      user.id,
      recentSql,
    ),
  ])
  for (const l of deadlines) {
    const due = toIso(l.due_at)
    drafts.push({
      id: `deadline:${l.id}`,
      kind: 'deadline',
      title: name(l),
      course: name({ title_uz: l.c_title_uz, title_ru: l.c_title_ru }),
      when: due,
      at: later(new Date(Date.parse(due) - UPCOMING_DAYS * DAY).toISOString(), toIso(l.created_at)),
      href: `/lab/${l.id}`,
    })
  }
  // Muddati yaqin dars allaqachon "topshirish muddati" sifatida chiqqan: ikkinchi marta ko'rsatilmaydi
  const withDeadline = new Set(deadlines.map((l) => l.id))
  for (const l of newLabs) {
    if (withDeadline.has(l.id)) continue
    drafts.push({
      id: `new_lab:${l.id}`,
      kind: 'new_lab',
      title: name(l),
      course: name({ title_uz: l.c_title_uz, title_ru: l.c_title_ru }),
      at: toIso(l.created_at),
      href: `/lab/${l.id}`,
    })
  }
  for (const c of certs) {
    drafts.push({
      id: `certificate:${c.code}`,
      kind: 'certificate',
      title: name({ title_uz: c.course_title_uz, title_ru: c.course_title_ru }),
      at: toIso(c.issued_at),
      href: `/sertifikat/${c.code}`,
    })
  }

  // 2b) Tavsiyalar: to'xtab qolgan kursni davom ettirish va tugatilgan kurs uchun sertifikat olish
  const mine = await all(
    `SELECT c.id, c.slug, c.title_uz, c.title_ru, en.created_at AS enrolled_at,
            (SELECT COUNT(*) FROM labs l WHERE l.course_id = c.id AND l.is_published = 1) AS total,
            (SELECT COUNT(*) FROM labs l JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?1
               WHERE l.course_id = c.id AND l.is_published = 1 AND p.test_passed_at IS NOT NULL) AS done,
            (SELECT MAX(p.updated_at) FROM lab_progress p JOIN labs l ON l.id = p.lab_id WHERE p.user_id = ?1 AND l.course_id = c.id) AS last_at,
            (SELECT l.id FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?1
               WHERE l.course_id = c.id AND l.is_published = 1 AND p.test_passed_at IS NULL ORDER BY l.sort_order, l.id LIMIT 1) AS next_lab,
            (SELECT 1 FROM certificates x WHERE x.user_id = ?1 AND x.course_id = c.id AND x.revoked_at IS NULL) AS has_cert
     FROM enrollments en JOIN courses c ON c.id = en.course_id
     WHERE en.user_id = ?1 AND c.is_published = 1 ORDER BY en.created_at DESC LIMIT 20`,
    user.id,
  )
  const stalled = mine
    .map((c) => ({ c, last: later(toIso(c.enrolled_at), toIso(c.last_at)) }))
    .filter(({ c, last }) => c.next_lab != null && last && now.getTime() - Date.parse(last) >= IDLE_DAYS * DAY && now.getTime() - Date.parse(last) <= RECENT_DAYS * DAY)
    .slice(0, 3)
  if (stalled.length > 0) {
    const ids = stalled.map(({ c }) => Number(c.next_lab))
    const titles = await all(`SELECT id, title_uz, title_ru FROM labs WHERE id IN (${ids.map((_, i) => `?${i + 1}`).join(', ')})`, ...ids)
    for (const { c, last } of stalled) {
      const lab = titles.find((t) => t.id === c.next_lab)
      // Muddati yaqin yoki yangi dars sifatida allaqachon ro'yxatda bo'lsa, takrorlanmaydi
      if (!lab || drafts.some((d) => d.href === `/lab/${lab.id}`)) continue
      drafts.push({ id: `continue:${c.id}`, kind: 'continue', title: name(lab), course: name(c), at: new Date(Date.parse(last) + IDLE_DAYS * DAY).toISOString(), href: `/lab/${lab.id}` })
    }
  }
  for (const c of mine) {
    if (Number(c.total) === 0 || Number(c.done) < Number(c.total) || c.has_cert) continue
    const at = toIso(c.last_at)
    if (!at || at < recentIso) continue
    drafts.push({ id: `certificate_ready:${c.id}`, kind: 'certificate_ready', title: name(c), at, href: `/kurslar/${c.slug}` })
  }

  // 2c) Admin e'lonlari (30 kun): auditoriya bo'yicha
  const audience = user.role === 'admin' ? `1 = 1` : user.role === 'teacher' ? `audience IN ('all', 'teachers')` : `audience IN ('all', 'students')`
  const news = await all(`SELECT id, title, body, title_ru, body_ru, created_at FROM announcements WHERE created_at >= ?1 AND ${audience} ORDER BY id DESC LIMIT 10`, recentIso)
  for (const a of news) {
    // Ruscha matn yozilgan bo'lsa rus tilida o'sha ko'rsatiladi; sarlavha va matn bir tilda bo'lishi uchun juft holda tanlanadi
    const ru = locale === 'ru' && !!a.title_ru
    const body = ru ? a.body_ru : a.body
    drafts.push({ id: `announcement:${a.id}`, kind: 'announcement', title: String(ru ? a.title_ru : a.title), body: body ? String(body) : undefined, at: toIso(a.created_at), href: '' })
  }

  // 3) O'qituvchi: kursi tasdiqlangani va kurslariga yangi yozilganlar
  if (user.role === 'teacher') {
    const [approved, joined] = await Promise.all([
      all(
        `SELECT id, slug, title_uz, title_ru, published_at FROM courses
         WHERE teacher_id = ?1 AND is_published = 1 AND published_at >= ?2 ORDER BY published_at DESC LIMIT 10`,
        user.id,
        recentIso,
      ),
      all(
        `SELECT c.id, c.title_uz, c.title_ru, COUNT(*) AS n, MAX(en.created_at) AS last_at
         FROM enrollments en JOIN courses c ON c.id = en.course_id
         WHERE c.teacher_id = ?1 AND en.created_at >= ?2 GROUP BY c.id ORDER BY last_at DESC LIMIT 10`,
        user.id,
        weekAgoSql,
      ),
    ])
    for (const c of approved) {
      drafts.push({ id: `course_approved:${c.id}`, kind: 'course_approved', title: name(c), at: toIso(c.published_at), href: `/kurslar/${c.slug}` })
    }
    for (const c of joined) {
      drafts.push({ id: `new_students:${c.id}`, kind: 'new_students', title: name(c), count: Number(c.n), at: toIso(c.last_at), href: `/oqituvchi/kurslar/${c.id}/oquvchilar` })
    }
    // Tekshiruv natijalari: qaytarilgan kurs va darslar (izohi bilan), tasdiqlangan darslar
    const [backCourses, backLabs, okLabs] = await Promise.all([
      all(`SELECT id, title_uz, title_ru, review_note, review_at FROM courses WHERE teacher_id = ?1 AND review_status = 'returned' AND review_at >= ?2 ORDER BY review_at DESC LIMIT 10`, user.id, recentIso),
      all(
        `SELECT l.id, l.title_uz, l.title_ru, l.review_note, l.review_at, c.title_uz AS c_title_uz, c.title_ru AS c_title_ru
         FROM labs l JOIN courses c ON c.id = l.course_id
         WHERE c.teacher_id = ?1 AND l.review_status = 'returned' AND l.review_at >= ?2 ORDER BY l.review_at DESC LIMIT 10`,
        user.id,
        recentIso,
      ),
      all(
        `SELECT l.id, l.title_uz, l.title_ru, l.review_at, c.title_uz AS c_title_uz, c.title_ru AS c_title_ru
         FROM labs l JOIN courses c ON c.id = l.course_id
         WHERE c.teacher_id = ?1 AND c.is_published = 1 AND l.is_published = 1 AND l.review_status IS NULL AND l.review_at >= ?2 ORDER BY l.review_at DESC LIMIT 10`,
        user.id,
        recentIso,
      ),
    ])
    for (const c of backCourses) {
      drafts.push({ id: `course_returned:${c.id}`, kind: 'course_returned', title: name(c), body: c.review_note ? String(c.review_note) : undefined, at: toIso(c.review_at), href: '/oqituvchi/kurslar' })
    }
    const courseName = (l: Row) => name({ title_uz: l.c_title_uz, title_ru: l.c_title_ru })
    for (const l of backLabs) {
      drafts.push({ id: `lab_returned:${l.id}`, kind: 'lab_returned', title: name(l), course: courseName(l), body: l.review_note ? String(l.review_note) : undefined, at: toIso(l.review_at), href: `/oqituvchi/laboratoriyalar/${l.id}` })
    }
    for (const l of okLabs) {
      drafts.push({ id: `lab_approved:${l.id}`, kind: 'lab_approved', title: name(l), course: courseName(l), at: toIso(l.review_at), href: `/lab/${l.id}` })
    }
  }

  // 4) Admin: o'qituvchi tekshiruvga yuborgan kurslar bitta yozuvda, tasdiq kutayotgan darslar yana bitta yozuvda
  if (user.role === 'admin') {
    const pending = await pendingCourses(db, locale)
    if (pending.length > 0) {
      const at = pending.map((p) => p.updatedAt).sort().at(-1)!
      drafts.push({ id: 'courses_pending', kind: 'courses_pending', title: pending.length === 1 ? pending[0].title : '', count: pending.length, at, href: '/admin/kurslar' })
    }
    const labs = await pendingLabs(db, locale)
    if (labs.length > 0) {
      const at = labs.map((l) => l.updatedAt).sort().at(-1)!
      drafts.push({ id: 'labs_pending', kind: 'labs_pending', title: labs.length === 1 ? labs[0].title : '', course: labs.length === 1 ? labs[0].course : undefined, count: labs.length, at, href: '/admin/laboratoriyalar' })
    }
  }

  // 5) Admin: chatda javob kutayotgan suhbatlar
  if (user.role === 'admin') {
    const w = await db.prepare(`SELECT COUNT(*) AS n, MAX(updated_at) AS last FROM chat_threads WHERE unread_admin > 0`).first<{ n: number; last: string | null }>()
    if (w && w.n > 0 && w.last) drafts.push({ id: 'chat_waiting', kind: 'chat_waiting', title: '', count: w.n, at: toIso(w.last), href: '/admin/chatlar' })
  }

  const seen = await db.prepare(`SELECT notifications_seen_at AS s FROM users WHERE id = ?1`).bind(user.id).first<{ s: string | null }>()
  const seenAt = seen?.s ? toIso(seen.s) : null
  const items = drafts
    .filter((d) => d.at)
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.id.localeCompare(b.id)))
    .slice(0, MAX_ITEMS)
    .map((d) => ({ ...d, unread: !seenAt || d.at > seenAt }))
  return { items, unread: items.filter((i) => i.unread).length, seenAt }
}

export interface PendingCourse {
  id: number
  title: string
  teacher: string
  labs: number
  /** Kurs yoki uning darslari oxirgi o'zgargan vaqt (ISO) */
  updatedAt: string
}

/** Admin tasdig'ini kutayotgan kurslar: o'qituvchi tekshiruvga yuborgan, hali e'lon qilinmagan */
export async function pendingCourses(db: D1Database, locale: Locale): Promise<PendingCourse[]> {
  const { results } = await db
    .prepare(
      `SELECT c.id, c.title_uz, c.title_ru, c.created_at, u.first_name, u.last_name,
              (SELECT COUNT(*) FROM labs l WHERE l.course_id = c.id) AS labs,
              c.review_at
       FROM courses c JOIN users u ON u.id = c.teacher_id
       WHERE c.is_published = 0 AND c.review_status = 'review'
       ORDER BY c.review_at DESC, c.created_at DESC LIMIT 50`,
    )
    .all<Row>()
  return results.map((r) => ({
    id: Number(r.id),
    title: localized(r, 'title', locale) ?? '',
    teacher: `${r.first_name} ${r.last_name ?? ''}`.trim(),
    labs: Number(r.labs),
    // Tekshiruvga yuborilgan vaqt
    updatedAt: later(toIso(r.created_at), toIso(r.review_at)),
  }))
}

export interface PendingLab {
  id: number
  title: string
  course: string
  teacher: string
  updatedAt: string
}

/** Admin tasdig'ini kutayotgan darslar: e'lon qilingan kursga o'qituvchi qo'shgan */
export async function pendingLabs(db: D1Database, locale: Locale): Promise<PendingLab[]> {
  const { results } = await db
    .prepare(
      `SELECT l.id, l.title_uz, l.title_ru, l.review_at, l.created_at, c.title_uz AS c_title_uz, c.title_ru AS c_title_ru, u.first_name, u.last_name
       FROM labs l JOIN courses c ON c.id = l.course_id LEFT JOIN users u ON u.id = c.teacher_id
       WHERE l.review_status = 'review' ORDER BY l.review_at DESC LIMIT 50`,
    )
    .all<Row>()
  return results.map((r) => ({
    id: Number(r.id),
    title: localized(r, 'title', locale) ?? '',
    course: localized({ title_uz: r.c_title_uz, title_ru: r.c_title_ru }, 'title', locale) ?? '',
    teacher: `${r.first_name ?? ''} ${r.last_name ?? ''}`.trim(),
    updatedAt: later(toIso(r.created_at), toIso(r.review_at)),
  }))
}
