/**
 * Kurs va fan bo'yicha o'zlashtirish hisobi: yagona qoida.
 * Hisobga faqat e'lon qilingan va testi bor darslar kiradi; dars testi topshirilganda "bajarilgan" bo'ladi.
 * Sertifikat, shaxsiy kabinet, bildirishnomalar va attestatsiya fanlari shu qoida bilan hisoblaydi,
 * shuning uchun "kurs tugadi, lekin 1/2 ko'rinadi" degan farq chiqmaydi (testi yo'q darsni topshirib bo'lmaydi).
 */

/** Hisobga kiradigan dars sharti (labs jadvali `l` nomi bilan) */
export const COUNTED_LAB = `l.is_published = 1 AND EXISTS (SELECT 1 FROM lab_questions q WHERE q.lab_id = l.id)`

type Scope = 'course_id' | 'subject_id'

/** Hisobga kiradigan darslar soni. owner: tashqi so'rovdagi kurs yoki fan id ifodasi (masalan `c.id`) */
export const totalSql = (owner: string, scope: Scope = 'course_id') => `(SELECT COUNT(*) FROM labs l WHERE l.${scope} = ${owner} AND ${COUNTED_LAB})`

/** Shulardan testi topshirilganlari. user: foydalanuvchi id parametri (masalan `?1`) */
export const doneSql = (owner: string, user: string, scope: Scope = 'course_id') =>
  `(SELECT COUNT(*) FROM labs l JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ${user}
     WHERE l.${scope} = ${owner} AND ${COUNTED_LAB} AND p.test_passed_at IS NOT NULL)`

/** Navbatdagi (testi hali topshirilmagan) dars id si */
export const nextLabSql = (owner: string, user: string) =>
  `(SELECT l.id FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ${user}
     WHERE l.course_id = ${owner} AND ${COUNTED_LAB} AND p.test_passed_at IS NULL ORDER BY l.sort_order, l.id LIMIT 1)`

export interface CourseProgress {
  total: number
  done: number
  /** Topshirilgan testlarning o'rtacha natijasi (foiz) */
  avg: number | null
  /** Kurs tugagan: kamida bitta hisobga kiradigan dars bor va hammasi topshirilgan */
  finished: boolean
}

export const isFinished = (total: unknown, done: unknown) => Number(total) > 0 && Number(done) >= Number(total)

export async function courseProgress(db: D1Database, userId: number, courseId: number): Promise<CourseProgress> {
  const r = await db
    .prepare(
      `SELECT COUNT(*) AS total, COUNT(p.test_passed_at) AS done, ROUND(AVG(CASE WHEN p.test_passed_at IS NOT NULL THEN p.best_score END)) AS avg
       FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?1
       WHERE l.course_id = ?2 AND ${COUNTED_LAB}`,
    )
    .bind(userId, courseId)
    .first<{ total: number; done: number; avg: number | null }>()
  const total = r?.total ?? 0
  const done = r?.done ?? 0
  return { total, done, avg: r?.avg ?? null, finished: isFinished(total, done) }
}
