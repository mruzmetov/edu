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
