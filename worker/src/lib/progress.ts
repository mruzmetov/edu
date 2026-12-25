/**
 * Kurs va fan bo'yicha o'zlashtirish hisobi: yagona qoida.
 * Hisobga faqat e'lon qilingan va testi yoki mashqi bor darslar kiradi. Dars testi topshirilganda, mashqi o'tish balidan
 * o'tganda "bajarilgan" bo'ladi; ikkalasi ham bor darsda ikkalasi ham kerak.
 * Sertifikat, shaxsiy kabinet, bildirishnomalar va attestatsiya fanlari shu qoida bilan hisoblaydi,
 * shuning uchun "kurs tugadi, lekin 1/2 ko'rinadi" degan farq chiqmaydi (testi ham, mashqi ham yo'q darsni topshirib bo'lmaydi).
 */

const HAS_TEST = `EXISTS (SELECT 1 FROM lab_questions q WHERE q.lab_id = l.id)`
const HAS_PRACTICE = `l.practice_json IS NOT NULL`

/** Hisobga kiradigan dars sharti (labs jadvali `l` nomi bilan) */
export const COUNTED_LAB = `l.is_published = 1 AND (${HAS_TEST} OR ${HAS_PRACTICE})`

/** Dars bajarilgan (labs `l`, lab_progress `p`; LEFT JOIN da yozuv yo'q bo'lsa 0): NULL qaytmaydi, NOT bilan ham ishlaydi */
export const LAB_DONE = `((p.test_passed_at IS NOT NULL OR p.practice_done_at IS NOT NULL)
  AND (p.test_passed_at IS NOT NULL OR NOT ${HAS_TEST}) AND (p.practice_done_at IS NOT NULL OR NOT ${HAS_PRACTICE}))`

/** Dars bajarilgan vaqt (LAB_DONE bajarilgan yozuvlar uchun): oxirgi tugagan qism */
export const LAB_DONE_AT = `MAX(COALESCE(p.test_passed_at, ''), COALESCE(p.practice_done_at, ''))`

/** Darsning bali: test natijasi, testi bo'lmasa mashq aniqligi */
const LAB_SCORE = `CASE WHEN p.test_passed_at IS NOT NULL THEN p.best_score ELSE p.practice_best END`

type Scope = 'course_id' | 'subject_id'

/** Hisobga kiradigan darslar soni. owner: tashqi so'rovdagi kurs yoki fan id ifodasi (masalan `c.id`) */
export const totalSql = (owner: string, scope: Scope = 'course_id') => `(SELECT COUNT(*) FROM labs l WHERE l.${scope} = ${owner} AND ${COUNTED_LAB})`

/** Shulardan bajarilganlari. user: foydalanuvchi id parametri (masalan `?1`) */
export const doneSql = (owner: string, user: string, scope: Scope = 'course_id') =>
  `(SELECT COUNT(*) FROM labs l JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ${user}
     WHERE l.${scope} = ${owner} AND ${COUNTED_LAB} AND ${LAB_DONE})`

/** Navbatdagi (hali bajarilmagan) dars id si */
export const nextLabSql = (owner: string, user: string) =>
  `(SELECT l.id FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ${user}
     WHERE l.course_id = ${owner} AND ${COUNTED_LAB} AND NOT ${LAB_DONE} ORDER BY l.sort_order, l.id LIMIT 1)`

export interface CourseProgress {
  total: number
  done: number
  /** Bajarilgan darslarning o'rtacha natijasi: test bali yoki mashq aniqligi (foiz) */
  avg: number | null
  /** Kurs tugagan: kamida bitta hisobga kiradigan dars bor va hammasi topshirilgan */
  finished: boolean
}

export const isFinished = (total: unknown, done: unknown) => Number(total) > 0 && Number(done) >= Number(total)

export async function courseProgress(db: D1Database, userId: number, courseId: number): Promise<CourseProgress> {
  const r = await db
    .prepare(
      `SELECT COUNT(*) AS total, COALESCE(SUM(${LAB_DONE}), 0) AS done, ROUND(AVG(CASE WHEN ${LAB_DONE} THEN ${LAB_SCORE} END)) AS avg
       FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?1
       WHERE l.course_id = ?2 AND ${COUNTED_LAB}`,
    )
    .bind(userId, courseId)
    .first<{ total: number; done: number; avg: number | null }>()
  const total = r?.total ?? 0
  const done = r?.done ?? 0
  return { total, done, avg: r?.avg ?? null, finished: isFinished(total, done) }
}
