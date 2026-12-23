import { fullDay } from '../../lib/dates'

/** Interfeys tiliga mos Intl locale (uz -> uz-UZ, ru -> ru-RU) */
export function localeOf(lang: string | undefined): string {
  return lang?.startsWith('ru') ? 'ru-RU' : 'uz-UZ'
}

/** Butun sonni til bo'yicha guruhlab chiqaradi (12 345) */
export function formatNumber(n: number, lang: string | undefined): string {
  return n.toLocaleString(localeOf(lang))
}

/** "YYYY-MM-DD" kun kalitini hafta kuni bilan to'liq sana ko'rinishida chiqaradi (oy va kun nomlari lib/dates.ts da) */
export function formatDayKey(key: string, lang: string | undefined): string {
  return fullDay(key, lang)
}
