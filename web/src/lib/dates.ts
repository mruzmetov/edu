/** Toshkent vaqti (UTC+5) bilan ishlash uchun yordamchilar. Foydalanuvchi qayerda bo'lmasin, kalendar Toshkent bo'yicha. */
const OFFSET_MS = 5 * 3_600_000

export function tashkentDayKey(iso: string | Date): string {
  const t = typeof iso === 'string' ? Date.parse(iso) : iso.getTime()
  return new Date(t + OFFSET_MS).toISOString().slice(0, 10)
}

export function todayKey(): string {
  return tashkentDayKey(new Date())
}

export function addDaysKey(key: string, n: number): string {
  const d = new Date(`${key}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Dushanbadan boshlanadigan 6 haftalik oy to'ri */
export function monthGrid(year: number, month: number): string[] {
  const first = new Date(Date.UTC(year, month, 1))
  const dow = (first.getUTCDay() + 6) % 7 // 0 = dushanba
  const start = addDaysKey(first.toISOString().slice(0, 10), -dow)
  return Array.from({ length: 42 }, (_, i) => addDaysKey(start, i))
}

/** Hafta (dushanba-yakshanba) kunlari */
export function weekDays(key: string): string[] {
  const d = new Date(`${key}T00:00:00Z`)
  const dow = (d.getUTCDay() + 6) % 7
  const start = addDaysKey(key, -dow)
  return Array.from({ length: 7 }, (_, i) => addDaysKey(start, i))
}

export function timeHM(iso: string): string {
  return new Date(Date.parse(iso) + OFFSET_MS).toISOString().slice(11, 16)
}

/** <input type="datetime-local"> qiymati (Toshkent) <-> ISO */
export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return ''
  return new Date(Date.parse(iso) + OFFSET_MS).toISOString().slice(0, 16)
}
export function localInputToIso(v: string): string | null {
  return v ? new Date(`${v}:00+05:00`).toISOString() : null
}

const MONTHS_UZ = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const MONTHS_RU = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']

const MONTHS_UZ_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek']
const MONTHS_RU_SHORT = ['янв.', 'февр.', 'мар.', 'апр.', 'мая', 'июн.', 'июл.', 'авг.', 'сент.', 'окт.', 'нояб.', 'дек.']
// Dushanbadan boshlab
const WEEKDAYS_UZ = ['dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba', 'yakshanba']
const WEEKDAYS_RU = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье']

/** Bazadagi "YYYY-MM-DD HH:MM:SS" (UTC) yoki ISO qiymatni vaqt belgisiga aylantiradi; tushunarsiz bo'lsa NaN */
function parseStamp(value: string): number {
  return Date.parse(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value) ? `${value.replace(' ', 'T')}Z` : value)
}

/**
 * "YYYY-MM-DD" kun kalitini hafta kuni bilan to'liq yozadi: "2026-yil 23-dekabr, chorshanba" / "среда, 23 декабря 2026 г.".
 * Brauzerning o'zbekcha Intl ma'lumotiga tayanmaydi (u bo'lmasa "2026 M12 23, Wed" chiqardi).
 */
export function fullDay(key: string, lang: string | undefined): string {
  const d = new Date(`${key}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return key
  const [y, m, day] = key.split('-').map(Number)
  const dow = (d.getUTCDay() + 6) % 7
  return lang?.startsWith('ru') ? `${WEEKDAYS_RU[dow]}, ${day} ${MONTHS_RU[m - 1]} ${y} г.` : `${y}-yil ${day}-${MONTHS_UZ[m - 1]}, ${WEEKDAYS_UZ[dow]}`
}

/**
 * Jadval uchun ixcham sana, Toshkent bo'yicha: "23-dek 2026, 15:04" / "23 дек. 2026 г., 15:04". withTime = false bo'lsa soatsiz.
 */
export function shortDate(value: string, lang: string | undefined, withTime = true): string {
  const t = parseStamp(value)
  if (Number.isNaN(t)) return value
  const local = new Date(t + OFFSET_MS).toISOString()
  const [y, m, day] = local.slice(0, 10).split('-').map(Number)
  const date = lang?.startsWith('ru') ? `${day} ${MONTHS_RU_SHORT[m - 1]} ${y} г.` : `${day}-${MONTHS_UZ_SHORT[m - 1]} ${y}`
  return withTime ? `${date}, ${local.slice(11, 16)}` : date
}

/**
 * Bazadagi vaqtni ("YYYY-MM-DD HH:MM:SS", UTC yoki ISO) Toshkent bo'yicha to'liq sana qilib yozadi:
 * "2026-yil 20-dekabr" / "20 декабря 2026 г.". Oy nomlari shu yerda: ba'zi brauzerlarda o'zbekcha Intl ma'lumoti yo'q
 * ("2026 M12 20" chiqadi), sertifikatda esa sana har doim bir xil o'qilishi kerak.
 */
export function longDate(value: string, lang: string | undefined): string {
  const iso = /[TZ]/.test(value) ? value : `${value.replace(' ', 'T')}Z`
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return value
  const [y, m, day] = tashkentDayKey(iso).split('-').map(Number)
  return lang?.startsWith('ru') ? `${day} ${MONTHS_RU[m - 1]} ${y} г.` : `${y}-yil ${day}-${MONTHS_UZ[m - 1]}`
}

/**
 * Tadbir yoki muddat vaqti, Toshkent bo'yicha qisqa ko'rinishda: "23-dekabr, 15:00" / "23 декабря, 15:00".
 * allDay bo'lsa soat yozilmaydi.
 */
export function dayTime(value: string, lang: string | undefined, allDay = false): string {
  const t = Date.parse(value)
  if (Number.isNaN(t)) return value
  const [, m, day] = tashkentDayKey(value).split('-').map(Number)
  const ru = lang?.startsWith('ru')
  const date = ru ? `${day} ${MONTHS_RU[m - 1]}` : `${day}-${MONTHS_UZ[m - 1]}`
  if (allDay) return date
  // Toshkent UTC+5, yozgi vaqt yo'q
  const local = new Date(t + 5 * 3_600_000)
  const hh = String(local.getUTCHours()).padStart(2, '0')
  const mm = String(local.getUTCMinutes()).padStart(2, '0')
  return `${date}, ${hh}:${mm}`
}
