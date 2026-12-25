import { NEW_LETTERS } from '../../../../shared/alphabet'
import { DEFAULT_LANGUAGE, fixApostrophes, isLetterOf, type LanguageId } from '../../../../shared/languages'

/**
 * Klaviatura tartiblari, tillar bo'yicha. Tilning birinchi tartibi asosiy hisoblanadi.
 * Yangi o'zbek alifbosi uchun yagona rasmiy tartib hali tasdiqlanmagan (2026-yil dekabr holati), shuning uchun tartib
 * kodga yozilmagan, shu ro'yxatdagi ma'lumot: standart chiqsa, uni ro'yxat boshiga qo'shish va approximate belgisini
 * olib tashlash yetarli.
 */
export interface KeyboardLayout {
  id: string
  lang: LanguageId
  /** Jismoniy tugma (KeyboardEvent.code) -> shu tugma beradigan belgi. Ko'rsatilmagan tugma odatdagi lotin belgisini beradi */
  keys: Record<string, string>
  /** Shift bilan chiqadigan tinish belgilari (odatdagi inglizcha joyidan farq qilsa) */
  shifted?: Record<string, string>
  /** Rasmiy taklifga yaqin, lekin tasdiqlanmagan tartib: ro'yxatda "taxminiy" deb ko'rsatiladi */
  approximate?: boolean
}

export const LAYOUTS: KeyboardLayout[] = [
  // Senatda (10.09.2026) yangi harflarni [ ] \ ; ' tugmalari hududiga qo'yish taklif qilingan; qaysi harf qaysi tugmada
  // bo'lishi aytilmagan, shuning uchun taqsimot taxminiy. W va C joyida qoladi
  { id: 'zone', lang: 'uz-new', approximate: true, keys: { BracketLeft: 'ğ', BracketRight: 'ş', Semicolon: 'ö', Quote: 'ç' } },
  { id: 'wc', lang: 'uz-new', keys: { KeyW: 'ş', KeyC: 'ç', BracketLeft: 'ğ', BracketRight: 'ö' } },
  { id: 'quote', lang: 'uz-new', keys: { KeyW: 'ş', KeyC: 'ç', Quote: 'ö', Backslash: 'ğ' } },
  // Turkcha Q tartibi: ko'p kompyuterda tayyor turadi
  { id: 'tr', lang: 'uz-new', keys: { Semicolon: 'ş', Period: 'ç', BracketLeft: 'ğ', Comma: 'ö', Slash: '.', Backslash: ',' } },
  { id: 'qwerty', lang: 'en', keys: {} },
  // Windows'dagi odatdagi ruscha tartib (ЙЦУКЕН)
  {
    id: 'jcuken',
    lang: 'ru',
    keys: {
      Backquote: 'ё', KeyQ: 'й', KeyW: 'ц', KeyE: 'у', KeyR: 'к', KeyT: 'е', KeyY: 'н', KeyU: 'г', KeyI: 'ш', KeyO: 'щ', KeyP: 'з', BracketLeft: 'х', BracketRight: 'ъ',
      KeyA: 'ф', KeyS: 'ы', KeyD: 'в', KeyF: 'а', KeyG: 'п', KeyH: 'р', KeyJ: 'о', KeyK: 'л', KeyL: 'д', Semicolon: 'ж', Quote: 'э',
      KeyZ: 'я', KeyX: 'ч', KeyC: 'с', KeyV: 'м', KeyB: 'и', KeyN: 'т', KeyM: 'ь', Comma: 'б', Period: 'ю', Slash: '.',
    },
    shifted: { Slash: ',', Digit4: ';', Digit6: ':', Digit7: '?' },
  },
]
export const layoutsFor = (lang: LanguageId): KeyboardLayout[] => LAYOUTS.filter((l) => l.lang === lang)

/** Ekrandagi klaviatura (telefon). O'zbekchada w va c o'rnida ş va ç turadi */
const PHONE: Record<LanguageId, string[]> = {
  'uz-new': ['qşertyuiopğ', 'asdfghjklö', 'zxçvbnm'],
  en: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
  ru: ['йцукенгшщзх', 'фывапролджэ', 'ячсмитьбюъё'],
}

/** Ekrandagi bitta tugma; muted: alifboda yo'q, home: ko'rsatkich barmoq turadigan tugma (haqiqiysida bo'rtiq bor) */
export interface KeyCap {
  char: string
  muted?: boolean
  home?: boolean
}
/** offset: qatorning chapdan surilishi, tugmaning choragi hisobida */
export interface KeyRow {
  offset: number
  caps: KeyCap[]
}
export const phoneRows = (lang: LanguageId): KeyRow[] => PHONE[lang].map((r) => ({ offset: 0, caps: [...r].map((char) => ({ char })) }))

const DIGITS = ['Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal']
const ROWS = [
  ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', 'Backslash'],
  ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'],
  ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'],
]
const CODES = [...DIGITS, ...ROWS.flat()]
const PUNCTUATION: Record<string, string> = { Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' }

/** Tugmaning odatdagi (inglizcha klaviaturadagi) belgisi */
export const baseChar = (code: string): string => (/^Key[A-Z]$/.test(code) ? code[3].toLowerCase() : /^Digit\d$/.test(code) ? code[5] : (PUNCTUATION[code] ?? ''))
export const charOf = (layout: KeyboardLayout, code: string): string => layout.keys[code] ?? (code === 'Backquote' ? '`' : fixApostrophes(baseChar(code), layout.lang))
/** Belgini beradigan tugma (yordam matni uchun) */
export const codeOf = (layout: KeyboardLayout, char: string): string | undefined => CODES.find((k) => charOf(layout, k) === char)
/** Shift bilan chiqadigan belgining tugmasi, faqat inglizcha joyidan farq qilsa */
export const shiftedCodeOf = (layout: KeyboardLayout, char: string): string | undefined => Object.keys(layout.shifted ?? {}).find((k) => layout.shifted![k] === char)

/** Tugma ustidagi yozuv (yordam matni va tartib nomi uchun) */
export const keyLabel = (code: string): string => baseChar(code).toUpperCase()

/** Haqiqiy klaviaturada qatorlar surilgan: raqamlar qatoriga nisbatan Q 1,5, A 1,75, Z 2,25 tugma o'ngda */
const OFFSETS = { digits: 0, rows: [6, 7, 9] }

/**
 * Kompyuter klaviaturasi rasmi. Har tugma o'z joyida turadi: alifboda yo'q tugmalar ham ko'rsatiladi (xira), aks holda
 * qolgan harflar surilib, qaramasdan yozishni o'rganayotgan odam noto'g'ri joyni eslab qoladi.
 * Raqamlar qatori faqat unda harf bo'lsa chiqadi (ruscha ё).
 */
export function desktopRows(layout: KeyboardLayout): KeyRow[] {
  const cap = (code: string): KeyCap => {
    const char = charOf(layout, code)
    return { char, home: code === 'KeyF' || code === 'KeyJ', muted: !isLetterOf(layout.lang, char) && char !== '.' && char !== ',' }
  }
  const digits = DIGITS.some((k) => layout.keys[k])
  const first = digits ? 0 : OFFSETS.rows[0]
  return [
    ...(digits ? [{ offset: OFFSETS.digits, caps: DIGITS.map(cap) }] : []),
    ...ROWS.map((r, i) => ({ offset: OFFSETS.rows[i] - first, caps: r.map(cap).filter((c) => c.char !== '\\' && c.char !== '/') })),
  ]
}

/** "Ş = ] · Ç = ' · Ö = ; · Ğ = [": yangi o'zbek tartiblarining nomi, tarjima talab qilmaydi */
export const layoutLabel = (layout: KeyboardLayout): string => NEW_LETTERS.map((l) => `${l.toUpperCase()} = ${keyLabel(codeOf(layout, l) ?? '')}`).join(' · ')

const FINGERS = [
  ['leftPinky', ['Backquote', 'Digit1', 'KeyQ', 'KeyA', 'KeyZ']],
  ['leftRing', ['Digit2', 'KeyW', 'KeyS', 'KeyX']],
  ['leftMiddle', ['Digit3', 'KeyE', 'KeyD', 'KeyC']],
  ['leftIndex', ['Digit4', 'Digit5', 'KeyR', 'KeyF', 'KeyV', 'KeyT', 'KeyG', 'KeyB']],
  ['rightIndex', ['Digit6', 'Digit7', 'KeyY', 'KeyH', 'KeyN', 'KeyU', 'KeyJ', 'KeyM']],
  ['rightMiddle', ['Digit8', 'KeyI', 'KeyK', 'Comma']],
  ['rightRing', ['Digit9', 'KeyO', 'KeyL', 'Period']],
] as const
export type Finger = (typeof FINGERS)[number][0] | 'rightPinky'
export const fingerOf = (code: string): Finger => FINGERS.find(([, keys]) => (keys as readonly string[]).includes(code))?.[0] ?? 'rightPinky'

const layoutKey = (lang: LanguageId) => (lang === DEFAULT_LANGUAGE ? 'edu.keyboard' : `edu.keyboard.${lang}`)
export function savedLayout(lang: LanguageId): KeyboardLayout {
  const list = layoutsFor(lang)
  try {
    const id = localStorage.getItem(layoutKey(lang))
    return list.find((l) => l.id === id) ?? list[0]
  } catch {
    return list[0]
  }
}
export const rememberLayout = (layout: KeyboardLayout) => store(layoutKey(layout.lang), layout.id)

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
