/** Toshkent vaqti (UTC+5, yozgi vaqt yo'q) bo'yicha sana: YYYY-MM-DD */
export function tashkentDay(d = new Date()): string {
  return new Date(d.getTime() + 5 * 3_600_000).toISOString().slice(0, 10)
}

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/**
 * Ketma-ket faol kunlar soni. Bugun hali faollik bo'lmasa, kechagi kundan hisoblanadi
 * (seriya kun oxirigacha uzilmaydi).
 */
export function currentStreak(days: string[], today: string): number {
  const set = new Set(days)
  let cursor = set.has(today) ? today : addDays(today, -1)
  let n = 0
  while (set.has(cursor)) {
    n++
    cursor = addDays(cursor, -1)
  }
  return n
}

export function longestStreak(days: string[]): number {
  const sorted = [...new Set(days)].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

export interface Stats {
  xp: number
  labsPassed: number
  perfectTests: number
  longestStreak: number
  videos: number
  certificates: number
  reviewDays: number
}

export const ACHIEVEMENTS: { id: string; icon: string; test: (s: Stats) => boolean }[] = [
  { id: 'first_step', icon: '🚀', test: () => true },
  { id: 'first_video', icon: '🎬', test: (s) => s.videos >= 1 },
  { id: 'first_lab', icon: '🧪', test: (s) => s.labsPassed >= 1 },
  { id: 'labs_5', icon: '🔬', test: (s) => s.labsPassed >= 5 },
  { id: 'perfect', icon: '💯', test: (s) => s.perfectTests >= 1 },
  { id: 'streak_3', icon: '🔥', test: (s) => s.longestStreak >= 3 },
  { id: 'streak_7', icon: '⚡', test: (s) => s.longestStreak >= 7 },
  { id: 'review_3', icon: '🧠', test: (s) => s.reviewDays >= 3 },
  { id: 'first_cert', icon: '🎓', test: (s) => s.certificates >= 1 },
  { id: 'level_2', icon: '⭐', test: (s) => s.xp >= 500 },
  { id: 'level_5', icon: '🏆', test: (s) => s.xp >= 2000 },
]

export function achievements(s: Stats) {
  return ACHIEVEMENTS.map((a) => ({ id: a.id, icon: a.icon, earned: a.test(s) }))
}
