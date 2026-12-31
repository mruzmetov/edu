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

/**
 * Darsdan o'tilgan: shundan keyin kursning keyingi darsi ochiladi (labs `l`, lab_progress `p`).
 * Testi yoki mashqi bor dars LAB_DONE qoidasi bilan (sertifikat bilan bir xil), qolganida barcha materiallar ko'rilgan bo'lishi kerak.
 */
export const LAB_PASSED = `(CASE WHEN ${HAS_TEST} OR ${HAS_PRACTICE} THEN ${LAB_DONE}
  ELSE (l.youtube_id IS NULL OR p.video_done_at IS NOT NULL) AND (l.presentation_url IS NULL OR p.slides_done_at IS NOT NULL)
    AND (l.simulation_url IS NULL OR p.sim_done_at IS NOT NULL) END)`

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

/** Navbatdagi dars id si: birinchi o'tilmagan dars. U doim ochiq, chunki undan oldingilarining hammasi o'tilgan */
export const nextLabSql = (owner: string, user: string) =>
  `(SELECT l.id FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ${user}
     WHERE l.course_id = ${owner} AND l.is_published = 1 AND NOT ${LAB_PASSED} ORDER BY l.sort_order, l.id LIMIT 1)`

/**
 * Ketma-ketlik qulfi: shu darsdan oldin turgan birinchi o'tilmagan dars (yo'q bo'lsa null, ya'ni dars ochiq).
 * Bir marta o'tilgan dars ochiq qoladi: oldiga keyin yangi dars qo'shilsa ham o'quvchi unga qayta oladi.
 */
export async function blockingLab(db: D1Database, userId: number, lab: { id: unknown; course_id?: unknown; sort_order?: unknown }) {
  if (lab.course_id == null) return null
  return db
    .prepare(
      `SELECT l.id, l.title_uz, l.title_ru FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?1
       WHERE l.course_id = ?2 AND l.is_published = 1 AND (l.sort_order, l.id) < (?3, ?4) AND NOT ${LAB_PASSED}
         AND NOT EXISTS (SELECT 1 FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?1 WHERE l.id = ?4 AND ${LAB_PASSED})
       ORDER BY l.sort_order, l.id LIMIT 1`,
    )
    .bind(userId, lab.course_id, lab.sort_order, lab.id)
    .first<Record<string, unknown>>()
}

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
