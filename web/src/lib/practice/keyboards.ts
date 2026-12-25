import { NEW_LETTERS } from '../../../../shared/alphabet'

/**
 * Klaviatura tartiblari. Yangi alifbo uchun yagona rasmiy tartib hali e'lon qilinmagan, shuning uchun tartib kodga
 * yozilmagan, shu ro'yxatdagi ma'lumot: standart chiqsa, uni ro'yxat boshiga qo'shish yetarli (birinchisi asosiy hisoblanadi).
 * keys: jismoniy tugma (KeyboardEvent.code) -> shu tugma beradigan belgi. Ko'rsatilmagan tugma odatdagi lotin harfini beradi.
 */
export interface KeyboardLayout {
  id: string
  keys: Record<string, string>
}

export const LAYOUTS: KeyboardLayout[] = [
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

/** Tugmaning ustida yozilgan odatdagi belgi */
export const baseChar = (code: string): string => (/^Key[A-Z]$/.test(code) ? code[3].toLowerCase() : (PUNCTUATION[code] ?? ''))
export const charOf = (layout: KeyboardLayout, code: string): string => layout.keys[code] ?? baseChar(code)
/** Belgini beradigan tugma (yordam matni uchun) */
export const codeOf = (layout: KeyboardLayout, char: string): string | undefined => ROWS.flat().find((k) => charOf(layout, k) === char)

/** Kompyuter klaviaturasi rasmi: alifboda yo'q harflar (w, c) ko'rsatilmaydi */
export const desktopRows = (layout: KeyboardLayout): string[][] => ROWS.map((r) => r.map((k) => charOf(layout, k)).filter((c) => /[a-zşçöğ.,ʼ]/.test(c) && c !== 'w' && c !== 'c'))

/** "Ş W · Ç C · Ö ] · Ğ [": tartib nomi tarjima talab qilmaydi */
export const layoutLabel = (layout: KeyboardLayout): string => NEW_LETTERS.map((l) => `${l.toUpperCase()} = ${baseChar(codeOf(layout, l) ?? '').toUpperCase()}`).join(', ')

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
export function rememberLayout(id: string) {
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    /* maxfiy rejim: tanlov shu sahifada ishlaydi, eslab qolinmaydi */
  }
}
