/**
 * Test javobini urinib topishdan himoya.
 * Muvaffaqiyatsiz urinishdan keyin keyingi urinishgacha kutish: 1-xato 1 daqiqa, 2-si 5 daqiqa, keyingilari 15 daqiqa.
 * Test topshirilgach kutish yo'q (to'g'ri javoblar baribir ko'rsatiladi).
 */
export const COOLDOWN_MINUTES = [1, 5, 15] as const

export function cooldownMinutes(failStreak: number): number {
  if (failStreak <= 0) return 0
  return COOLDOWN_MINUTES[Math.min(failStreak, COOLDOWN_MINUTES.length) - 1]
}

/** Keyingi urinish mumkin bo'ladigan vaqt; kutish kerak bo'lmasa null */
export function retryAt(progress: { test_passed_at?: unknown; test_fail_streak?: unknown; test_failed_at?: unknown } | null | undefined, now = Date.now()): string | null {
  if (!progress || progress.test_passed_at) return null
  const failedAt = typeof progress.test_failed_at === 'string' ? Date.parse(progress.test_failed_at) : NaN
  const minutes = cooldownMinutes(Number(progress.test_fail_streak) || 0)
  if (!minutes || Number.isNaN(failedAt)) return null
  const until = failedAt + minutes * 60_000
  return until > now ? new Date(until).toISOString() : null
}

/** Fisher–Yates: massivni joyida aralashtiradi */
export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

/**
 * Javoblarni savol tartibiga keltiradi.
 * Yangi ko'rinish: { [savolId]: variantIndeksi } (savollar aralashtirilganda ham to'g'ri baholanadi).
 * Eski ko'rinish: tartib bo'yicha massiv.
 */
export function answersInOrder(questionIds: number[], answers: unknown): unknown[] {
  if (Array.isArray(answers)) return answers
  if (answers && typeof answers === 'object') {
    const map = answers as Record<string, unknown>
    return questionIds.map((id) => map[String(id)])
  }
  return []
}

/**
 * Test tarkibining belgisi: savollar to'plami, variantlari va to'g'ri javoblari o'zgarsa belgi ham o'zgaradi.
 * O'quvchi testni ochgandan keyin muallif savollarni tahrirlasa, eski javoblar yangi savollarga solishtirilmaydi:
 * mijoz belgini javob bilan birga yuboradi, mos kelmasa test qayta yuklanadi (FNV-1a, 32 bit).
 */
export function testRevision(questions: { id: number; correct_index: number; options_json?: unknown }[]): string {
  let h = 0x811c9dc5
  const text = questions.map((q) => `${q.id}:${q.correct_index}:${typeof q.options_json === 'string' ? q.options_json : ''}`).join('|')
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

/**
 * XP uchun eng kam ko'rish vaqti (darsni birinchi ochgandan beri, ms).
 * Video, slayd va simulyatsiya uchun XP oddiy so'rov bilan darhol olinmaydi: avval dars ochilgan bo'lishi va shu vaqt o'tishi kerak.
 */
export const MIN_VIEW_MS = { video: 30_000, slides: 15_000, sim: 15_000 } as const
export type ViewPart = keyof typeof MIN_VIEW_MS

/** Yana necha soniya kutish kerak; 0 bo'lsa bosqichni yakunlash mumkin. Dars hali ochilmagan bo'lsa to'liq vaqt */
export function viewWaitSec(part: ViewPart, openedAt: unknown, now = Date.now()): number {
  const opened = typeof openedAt === 'string' ? Date.parse(openedAt) : NaN
  const left = Number.isNaN(opened) ? MIN_VIEW_MS[part] : opened + MIN_VIEW_MS[part] - now
  return left > 0 ? Math.ceil(left / 1000) : 0
}
