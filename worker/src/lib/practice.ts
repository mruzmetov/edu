import { type LetterStats, type Practice, type PracticeScore, addLetters, cleanLetters, practiceWords, readPractice, weakLetters } from '../../../shared/practice'

/** Zaif harflar shuncha oxirgi mashqdan hisoblanadi: eski xatolar bugungi holatni bosib ketmaydi */
const RECENT_RESULTS = 30
/** Mashq natijalari shuncha kundan keyin tozalanadi (harf statistikasi uchun oxirgilari yetarli) */
export const RESULT_TTL_DAYS = 180

export async function saveResult(db: D1Database, userId: number, labId: number | null, score: PracticeScore, seconds: number) {
  await db
    .prepare(`INSERT INTO practice_results (user_id, lab_id, accuracy, wpm, seconds, letters_json) VALUES (?1, ?2, ?3, ?4, ?5, ?6)`)
    .bind(userId, labId, score.accuracy, score.wpm, Math.min(86_400, Math.round(seconds)), JSON.stringify(score.letters))
    .run()
}

export interface PracticeSummary {
  /** Hisobga olingan mashqlar soni; 0 bo'lsa kabinetda karta ko'rsatilmaydi */
  results: number
  accuracy: number | null
  wpm: number | null
  weak: { letter: string; accuracy: number; count: number }[]
}

export async function practiceSummary(db: D1Database, userId: number): Promise<PracticeSummary> {
  const { results } = await db
    .prepare(`SELECT accuracy, wpm, letters_json FROM practice_results WHERE user_id = ?1 ORDER BY id DESC LIMIT ${RECENT_RESULTS}`)
    .bind(userId)
    .all<{ accuracy: number; wpm: number | null; letters_json: string }>()
  const stats: LetterStats = {}
  for (const r of results) {
    try {
      addLetters(stats, cleanLetters(JSON.parse(r.letters_json)))
    } catch {
      // Buzilgan yozuv qolganlarini to'xtatmaydi
    }
  }
  const speeds = results.map((r) => r.wpm).filter((v): v is number => v != null)
  const mean = (list: number[]) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null)
  return { results: results.length, accuracy: mean(results.map((r) => r.accuracy)), wpm: mean(speeds), weak: weakLetters(stats) }
}

/** O'quvchi oxirgi bajargan mashqlardagi so'zlar: zaif harflar mashqi o'zi ko'rgan darslardan tuziladi */
export async function knownWords(db: D1Database, userId: number): Promise<string[]> {
  const { results } = await db
    .prepare(
      `SELECT practice_json FROM labs WHERE practice_json IS NOT NULL AND id IN
         (SELECT lab_id FROM lab_progress WHERE user_id = ?1 AND practice_attempts > 0 ORDER BY updated_at DESC LIMIT 12)`,
    )
    .bind(userId)
    .all<{ practice_json: string }>()
  const lists = results.map((r) => readPractice(r.practice_json)).filter((p): p is Practice => p !== null)
  return [...new Set(lists.flatMap(practiceWords))]
}
