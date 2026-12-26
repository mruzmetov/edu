/**
 * Kirishdan keyin qaytish: o'quvchi dars yoki kurs havolasidan kelgan bo'lsa, kirgach o'sha sahifaga qaytadi.
 * Manzil sessionStorage da ham saqlanadi: Telegram ilovasiga o'tib qaytganda sahifa qayta yuklanishi mumkin.
 */
const RETURN_KEY = 'edu.returnTo'
const BUY_KEY = 'edu.buyCourse'
const EXPIRED_KEY = 'edu.sessionExpired'
/** Saqlangan niyat shu muddatdan keyin eskiradi */
const TTL_MS = 30 * 60_000

export const DEFAULT_AFTER_LOGIN = '/panel'

/** Faqat saytning o'z ichki manzili qabul qilinadi (tashqi saytga yo'naltirib bo'lmaydi) */
export function safePath(value: unknown): string | null {
  if (typeof value !== 'string') return null
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\') || /[\u0000-\u001f]/.test(value)) return null
  if (value === '/kirish' || value.startsWith('/kirish?') || value.startsWith('/kirish/')) return null
  return value
}

function read<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const v = JSON.parse(raw) as { at: number; value: T }
    return Date.now() - v.at < TTL_MS ? v.value : null
  } catch {
    return null
  }
}
function write(key: string, value: unknown) {
  try {
    if (value == null) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), value }))
  } catch {
    /* maxfiy rejimda xotira yopiq bo'lishi mumkin: qaytish shunchaki ishlamaydi */
  }
}

/** Kirish sahifasiga o'tishdagi `state`: <Link to="/kirish" state={loginState(pathname)} /> */
export const loginState = (from: string) => ({ from })

export function rememberReturn(path: unknown) {
  const safe = safePath(path)
  if (safe) write(RETURN_KEY, safe)
}
export const peekReturn = () => safePath(read<string>(RETURN_KEY))
export const clearReturn = () => write(RETURN_KEY, null)

/** Mehmon pullik kurs narxini bosgan: kirgach shu kurs bo'yicha operatorga murojaat yuboriladi */
export const rememberBuy = (courseId: number) => write(BUY_KEY, courseId)
export function takeBuy(): number | null {
  const id = read<number>(BUY_KEY)
  write(BUY_KEY, null)
  return typeof id === 'number' && Number.isInteger(id) ? id : null
}

/** Sessiya ish paytida tugagan: kirish sahifasi buni tushuntiradi */
export const markSessionExpired = () => write(EXPIRED_KEY, true)
export const wasSessionExpired = () => read<boolean>(EXPIRED_KEY) === true
export const clearSessionExpired = () => write(EXPIRED_KEY, null)
