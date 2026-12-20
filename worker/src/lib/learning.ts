import { tashkentDay } from './gamification'

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/**
 * Leitner tizimi: har bir quti uchun keyingi takrorlashgacha kunlar.
 * To'g'ri javob savolni keyingi qutiga o'tkazadi, xato javob 1-qutiga qaytaradi.
 * 5-qutidan keyin to'g'ri javob berilsa savol "o'zlashtirilgan" hisoblanadi va navbatdan chiqadi.
 */
export const BOX_INTERVALS = [1, 3, 7, 14, 30] as const
export const MAX_BOX = BOX_INTERVALS.length

export type ReviewOutcome = { mastered: true } | { mastered: false; box: number; dueDay: string }

export function nextReview(box: number, correct: boolean, today: string): ReviewOutcome {
  if (!correct) return { mastered: false, box: 1, dueDay: addDays(today, BOX_INTERVALS[0]) }
  const next = Math.min(Math.max(box, 1), MAX_BOX) + 1
  if (next > MAX_BOX) return { mastered: true }
  return { mastered: false, box: next, dueDay: addDays(today, BOX_INTERVALS[next - 1]) }
}

/** Toshkent kunining boshlanishi UTC da (SQLite datetime() formatida: "YYYY-MM-DD HH:MM:SS") */
export function tashkentDayStartUtc(day: string): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) - 5 * 3_600_000).toISOString().replace('T', ' ').slice(0, 19)
}

/** Joriy hafta dushanbasi (Toshkent vaqti bo'yicha) */
export function weekStartDay(d = new Date()): string {
  const day = tashkentDay(d)
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay() // 0 = yakshanba
  return addDays(day, -((dow + 6) % 7))
}

/** Reytingda ko'rsatiladigan ism: shaxsiy ma'lumotni kamaytirish uchun familiyaning faqat bosh harfi */
export function publicName(first: string, last: string | null): string {
  const l = last?.trim()
  return l ? `${first.trim()} ${l.slice(0, 1).toUpperCase()}.` : first.trim()
}

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ' // 0/O, 1/I adashmasligi uchun

/** Sertifikat kodi: ZE-XXXX-XXXX (Zinnuraxon Education) (32^8 ≈ 10^12 variant) */
export function certificateCode(random: Uint8Array = crypto.getRandomValues(new Uint8Array(8))): string {
  const chars = [...random.slice(0, 8)].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('')
  return `ZE-${chars.slice(0, 4)}-${chars.slice(4)}`
}

export const CERT_CODE_RE = /^ZE-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/

/** Kunlik maqsad (XP). Duolingo/Khan Academy uslubidagi kichik, erishsa bo'ladigan maqsad */
export const DAILY_GOAL_XP = 50

export function todayKey(d = new Date()): number {
  return Number(tashkentDay(d).replace(/-/g, ''))
}
