const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']

/**
 * YYYY-MM-DD sanani mahalliy ko'rinishda chiqaradi: "20-dekabr" / "20 декабря".
 * Brauzerlarning uz-UZ lokali oy nomlarini to'g'ri bermaydi ("M12"), shuning uchun o'zbekcha qo'lda yoziladi.
 */
export function formatDay(day: string, lang: string, withYear = false): string {
  const [y, m, d] = day.split('-').map(Number)
  if (lang === 'ru') {
    return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString('ru-RU', {
      day: 'numeric',
      month: 'long',
      ...(withYear ? { year: 'numeric' } : {}),
      timeZone: 'UTC',
    })
  }
  return `${d}-${UZ_MONTHS[m - 1]}${withYear ? `, ${y}-yil` : ''}`
}

/** ISO vaqtgacha qolgan kun va soat */
export function timeLeft(untilIso: string, now = Date.now()): { d: number; h: number } {
  const ms = Math.max(0, Date.parse(untilIso) - now)
  const totalH = Math.floor(ms / 3_600_000)
  return { d: Math.floor(totalH / 24), h: totalH % 24 }
}

/** Kunlik maqsad bajarilish ulushi 0..1 */
export function goalRatio(xp: number, goal: number): number {
  if (goal <= 0) return 1
  return Math.min(1, Math.max(0, xp / goal))
}
