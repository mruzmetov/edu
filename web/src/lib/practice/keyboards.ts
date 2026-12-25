import { NEW_LETTERS } from '../../../../shared/alphabet'

/**
 * Klaviatura tartiblari. Yangi alifbo uchun yagona rasmiy tartib hali tasdiqlanmagan (2026-yil dekabr holati), shuning
 * uchun tartib kodga yozilmagan, shu ro'yxatdagi ma'lumot: standart chiqsa, uni ro'yxat boshiga qo'shish yetarli
 * (birinchisi asosiy hisoblanadi) va approximate belgisi olib tashlanadi.
 * keys: jismoniy tugma (KeyboardEvent.code) -> shu tugma beradigan belgi. Ko'rsatilmagan tugma odatdagi lotin harfini beradi.
 */
export interface KeyboardLayout {
  id: string
  keys: Record<string, string>
  /** Rasmiy taklifga yaqin, lekin tasdiqlanmagan tartib: ro'yxatda "taxminiy" deb ko'rsatiladi */
  approximate?: boolean
}

export const LAYOUTS: KeyboardLayout[] = [
  // Senatda (10.09.2026) yangi harflarni [ ] \ ; ' tugmalari hududiga qo'yish taklif qilingan; qaysi harf qaysi tugmada
  // bo'lishi aytilmagan, shuning uchun taqsimot taxminiy. W va C joyida qoladi
  { id: 'zone', approximate: true, keys: { BracketLeft: 'ğ', BracketRight: 'ş', Semicolon: 'ö', Quote: 'ç' } },
  { id: 'wc', keys: { KeyW: 'ş', KeyC: 'ç', BracketLeft: 'ğ', BracketRight: 'ö' } },
  { id: 'quote', keys: { KeyW: 'ş', KeyC: 'ç', Quote: 'ö', Backslash: 'ğ' } },
  // Turkcha Q tartibi: ko'p kompyuterda tayyor turadi
  { id: 'tr', keys: { Semicolon: 'ş', Period: 'ç', BracketLeft: 'ğ', Comma: 'ö', Slash: '.', Backslash: ',' } },
]

/** Ekrandagi klaviatura (telefon): w va c o'rnida ş va ç turadi */
export const PHONE_ROWS = ['qşertyuiopğ', 'asdfghjklö', 'zxçvbnm'].map((r) => [...r])

const ROWS = [
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', 'Backslash'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'],
  ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'],
]
const PUNCTUATION: Record<string, string> = { BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: 'ʼ', Comma: ',', Period: '.', Slash: '/' }

/** Tugmaning odatdagi belgisi */
export const baseChar = (code: string): string => (/^Key[A-Z]$/.test(code) ? code[3].toLowerCase() : (PUNCTUATION[code] ?? ''))
export const charOf = (layout: KeyboardLayout, code: string): string => layout.keys[code] ?? baseChar(code)
/** Belgini beradigan tugma (yordam matni uchun) */
export const codeOf = (layout: KeyboardLayout, char: string): string | undefined => ROWS.flat().find((k) => charOf(layout, k) === char)

/** Tugma ustidagi yozuv (yordam matni va tartib nomi uchun): tutuq belgisi emas, tugmadagi apostrof */
export const keyLabel = (code: string): string => (code === 'Quote' ? "'" : baseChar(code).toUpperCase())

/**
 * Kompyuter klaviaturasi rasmi. Har tugma o'z joyida turadi: alifboda yo'q W, C va belgilar ham ko'rsatiladi (xira),
 * aks holda qolgan harflar surilib, qaramasdan yozishni o'rganayotgan odam noto'g'ri joyni eslab qoladi.
 */
export const desktopRows = (layout: KeyboardLayout): string[][] => ROWS.map((r) => r.map((k) => charOf(layout, k)).filter((c) => c !== '\\' && c !== '/'))
/** Ko'rsatkich barmoqlar turadigan tugmalar: haqiqiy klaviaturada ularda bo'rtiq bor */
export const HOME_KEYS = ['f', 'j']

/** "Ş = ] · Ç = ' · Ö = ; · Ğ = [": tartib nomi tarjima talab qilmaydi */
export const layoutLabel = (layout: KeyboardLayout): string => NEW_LETTERS.map((l) => `${l.toUpperCase()} = ${keyLabel(codeOf(layout, l) ?? '')}`).join(' · ')

const FINGERS = [
  ['leftPinky', ['KeyQ', 'KeyA', 'KeyZ']],
  ['leftRing', ['KeyW', 'KeyS', 'KeyX']],
  ['leftMiddle', ['KeyE', 'KeyD', 'KeyC']],
  ['leftIndex', ['KeyR', 'KeyF', 'KeyV', 'KeyT', 'KeyG', 'KeyB']],
  ['rightIndex', ['KeyY', 'KeyH', 'KeyN', 'KeyU', 'KeyJ', 'KeyM']],
  ['rightMiddle', ['KeyI', 'KeyK', 'Comma']],
  ['rightRing', ['KeyO', 'KeyL', 'Period']],
] as const
export type Finger = (typeof FINGERS)[number][0] | 'rightPinky'
export const fingerOf = (code: string): Finger => FINGERS.find(([, keys]) => (keys as readonly string[]).includes(code))?.[0] ?? 'rightPinky'

const STORAGE_KEY = 'edu.keyboard'
export function savedLayout(): KeyboardLayout {
  try {
    const id = localStorage.getItem(STORAGE_KEY)
    return LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0]
  } catch {
    return LAYOUTS[0]
  }
}
export const rememberLayout = (id: string) => store(STORAGE_KEY, id)

/** Qaramasdan yozish: ekrandagi klaviatura rasmi yashiriladi, o'quvchi tanlovi eslab qolinadi */
const BLIND_KEY = 'edu.keyboard.blind'
export function savedBlind(): boolean {
  try {
    return localStorage.getItem(BLIND_KEY) === '1'
  } catch {
    return false
  }
}
export const rememberBlind = (on: boolean) => store(BLIND_KEY, on ? '1' : '0')

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* maxfiy rejim: tanlov shu sahifada ishlaydi, eslab qolinmaydi */
  }
}
