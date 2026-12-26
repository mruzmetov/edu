import type { SessionUser } from './session'

/** Kurs narxi so'mda; bepul kurs uchun 0 */
export function priceOf(course: { price?: unknown }): number {
  const n = Number(course.price)
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : 0
}

type CourseRef = { id?: unknown; price?: unknown; teacher_id?: unknown }

/** Admin va kurs muallifi to'lovsiz ko'radi */
export function isStaffOf(user: Pick<SessionUser, 'id' | 'role'> | null | undefined, course: CourseRef): boolean {
  return !!user && (user.role === 'admin' || (user.role === 'teacher' && course.teacher_id === user.id))
}

/**
 * Kursning barcha darslariga kirish huquqi.
 * Bepul kurs hammaga ochiq; pullik kursda admin, kurs muallifi yoki kursga yozilgan (admin kirish ochgan) foydalanuvchi.
 */
export async function hasCourseAccess(db: D1Database, user: Pick<SessionUser, 'id' | 'role'> | null | undefined, course: CourseRef): Promise<boolean> {
  if (priceOf(course) === 0) return true
  if (!user) return false
  if (isStaffOf(user, course)) return true
  return !!(await db.prepare(`SELECT 1 FROM enrollments WHERE user_id = ?1 AND course_id = ?2`).bind(user.id, course.id).first())
}

/** Pullik kursning birinchi darsi bepul tanishuv uchun ochiq */
export async function firstLabId(db: D1Database, courseId: unknown): Promise<number | null> {
  const r = await db.prepare(`SELECT id FROM labs WHERE course_id = ?1 AND is_published = 1 ORDER BY sort_order, id LIMIT 1`).bind(courseId).first<{ id: number }>()
  return r?.id ?? null
}
