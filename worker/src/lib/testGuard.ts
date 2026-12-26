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
