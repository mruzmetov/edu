/** Interfeys tiliga mos Intl locale (uz -> uz-UZ, ru -> ru-RU) */
export function localeOf(lang: string | undefined): string {
  return lang?.startsWith('ru') ? 'ru-RU' : 'uz-UZ'
}

/** Butun sonni til bo'yicha guruhlab chiqaradi (12 345) */
export function formatNumber(n: number, lang: string | undefined): string {
  return n.toLocaleString(localeOf(lang))
}

/** "YYYY-MM-DD" kun kalitini to'liq sana ko'rinishida chiqaradi (kalendar Toshkent bo'yicha, shuning uchun UTC) */
export function formatDayKey(key: string, lang: string | undefined, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }): string {
  const d = new Date(`${key}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return key
  try {
    return new Intl.DateTimeFormat(localeOf(lang), { ...opts, timeZone: 'UTC' }).format(d)
  } catch {
    return key.split('-').reverse().join('.')
  }
}
