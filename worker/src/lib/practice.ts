import { DEFAULT_LANGUAGE, isLanguage, type LanguageId } from '../../../shared/languages'
import { type LetterStats, type Practice, type PracticeScore, addLetters, cleanLetters, practiceWords, readPractice, weakLetters } from '../../../shared/practice'

/** Zaif harflar shuncha oxirgi mashqdan hisoblanadi: eski xatolar bugungi holatni bosib ketmaydi */
const RECENT_RESULTS = 30
/** Mashq natijalari shuncha kundan keyin tozalanadi (harf statistikasi uchun oxirgilari yetarli) */
export const RESULT_TTL_DAYS = 180

export async function saveResult(db: D1Database, userId: number, labId: number | null, lang: LanguageId, score: PracticeScore, seconds: number) {
  await db
    .prepare(`INSERT INTO practice_results (user_id, lab_id, accuracy, wpm, seconds, letters_json, lang) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`)
    .bind(userId, labId, score.accuracy, score.wpm, Math.min(86_400, Math.round(seconds)), JSON.stringify(score.letters), lang)
    .run()
}

export interface PracticeSummary {
  /** Ko'rsatilayotgan til va o'quvchi mashq qilgan tillar (oxirgisi birinchi) */
  lang: LanguageId
  languages: LanguageId[]
  /** Hisobga olingan mashqlar soni; 0 bo'lsa kabinetda karta ko'rsatilmaydi */
  results: number
  accuracy: number | null
  wpm: number | null
  weak: { letter: string; accuracy: number; count: number }[]
}

/** Bitta til bo'yicha hisob. want berilmasa oxirgi mashq qilingan til olinadi */
export async function practiceSummary(db: D1Database, userId: number, want?: LanguageId): Promise<PracticeSummary> {
  const used = await db.prepare(`SELECT lang FROM practice_results WHERE user_id = ?1 GROUP BY lang ORDER BY MAX(id) DESC`).bind(userId).all<{ lang: string }>()
  const languages = used.results.map((r) => r.lang).filter(isLanguage)
  const lang = want ?? languages[0] ?? DEFAULT_LANGUAGE
  if (!languages.includes(lang)) return { lang, languages, results: 0, accuracy: null, wpm: null, weak: [] }
  const { results } = await db
    .prepare(`SELECT accuracy, wpm, letters_json FROM practice_results WHERE user_id = ?1 AND lang = ?2 ORDER BY id DESC LIMIT ${RECENT_RESULTS}`)
    .bind(userId, lang)
    .all<{ accuracy: number; wpm: number | null; letters_json: string }>()
  const stats: LetterStats = {}
  for (const r of results) {
    try {
      addLetters(stats, cleanLetters(JSON.parse(r.letters_json), lang))
    } catch {
      // Buzilgan yozuv qolganlarini to'xtatmaydi
    }
  }
  const speeds = results.map((r) => r.wpm).filter((v): v is number => v != null)
  const mean = (list: number[]) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : null)
  return { lang, languages, results: results.length, accuracy: mean(results.map((r) => r.accuracy)), wpm: mean(speeds), weak: weakLetters(stats) }
}

/** O'quvchi oxirgi bajargan mashqlardagi so'zlar: zaif harflar mashqi o'zi ko'rgan darslardan tuziladi */
export async function knownWords(db: D1Database, userId: number, lang: LanguageId): Promise<string[]> {
  const { results } = await db
    .prepare(
      `SELECT l.practice_json FROM lab_progress p JOIN labs l ON l.id = p.lab_id
       WHERE p.user_id = ?1 AND p.practice_attempts > 0 AND l.practice_json ->> '$.alphabet' = ?2 ORDER BY p.updated_at DESC LIMIT 12`,
    )
    .bind(userId, lang)
    .all<{ practice_json: string }>()
  const lists = results.map((r) => readPractice(r.practice_json)).filter((p): p is Practice => p !== null)
  const words = [...new Set(lists.flatMap((p) => practiceWords(p)))]
  // Klaviatura kursining birinchi darslarida hali so'z yo'q: tugma mashqlaridagi bo'laklar olinadi
  return words.length >= 2 ? words : [...new Set([...words, ...lists.flatMap((p) => practiceWords(p, true))])]
}
