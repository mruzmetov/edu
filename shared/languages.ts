import { ALPHABET, normalizeText } from './alphabet'

/**
 * Mashq tillari. Birinchisi asosiy: til ko'rsatilmagan mashq yangi o'zbek lotinida deb olinadi.
 * Yangi til qo'shish: 1) shu ro'yxatga alifbosi, 2) web/src/lib/practice/keyboards.ts ga klaviaturasi,
 * 3) tarjimalardagi practice.languages ga nomi. Boshqa kod o'zgarmaydi.
 */
export const LANGUAGE_IDS = ['uz-new', 'en', 'ru'] as const
export type LanguageId = (typeof LANGUAGE_IDS)[number]
export const DEFAULT_LANGUAGE: LanguageId = LANGUAGE_IDS[0]

export interface PracticeLanguage {
  id: LanguageId
  /** HTML lang: ekran o'quvchisi so'zlarni shu tilda o'qiydi */
  tag: string
  /** Alifbo, bosh harflar bilan, o'z tartibida */
  letters: readonly string[]
  /** So'z ichidagi apostrof: o'zbekchada tutuq belgisi (harf qatorida), inglizchada oddiy belgi */
  apostrophe: string | null
  /** Eski va yangi yozuv farqiga qurilgan mashqlar (tushgan harf, eskidan yangiga, xatoni topish) shu tilda bormi */
  spelling: boolean
}

export const LANGUAGES: Record<LanguageId, PracticeLanguage> = {
  'uz-new': { id: 'uz-new', tag: 'uz', letters: ALPHABET, apostrophe: 'ʼ', spelling: true },
  en: { id: 'en', tag: 'en', letters: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], apostrophe: "'", spelling: false },
  ru: { id: 'ru', tag: 'ru', letters: [...'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'], apostrophe: null, spelling: false },
}

export const isLanguage = (v: unknown): v is LanguageId => (LANGUAGE_IDS as readonly unknown[]).includes(v)

const perLanguage = <T>(make: (l: PracticeLanguage) => T) => Object.fromEntries(LANGUAGE_IDS.map((id) => [id, make(LANGUAGES[id])])) as Record<LanguageId, T>
const LETTER_SETS = perLanguage((l) => new Set(l.letters.map((c) => c.toLowerCase())))
const TYPABLE_SETS = perLanguage((l) => new Set([...LETTER_SETS[l.id], ...'0123456789', ...' .,?!:;-', ...(l.apostrophe ? [l.apostrophe] : [])]))

/** Shu til alifbosidagi harf (statistika faqat ular uchun yuritiladi) */
export const isLetterOf = (lang: LanguageId, c: string): boolean => LETTER_SETS[lang].has(c)
/** Shu til klaviaturasida terib bo'ladigan belgi: harf, raqam yoki tinish belgisi */
export const isTypable = (lang: LanguageId, c: string): boolean => TYPABLE_SETS[lang].has(c)

const APOSTROPHES = /[\u0027\u0060\u00B4\u2018\u2019\u02BB\u02BC]/g
/** Har xil apostroflar shu tildagi yagona ko'rinishga keladi */
export const fixApostrophes = (text: string, lang: LanguageId): string => text.replace(APOSTROPHES, LANGUAGES[lang].apostrophe ?? "'")

/** Mashq matnini bir xil ko'rinishga keltirish; o'zbekchada qo'shimcha harf tuzatishlari ham bor */
export const normalizeFor = (text: string, lang: LanguageId): string => (lang === 'uz-new' ? normalizeText(text) : fixApostrophes(text.normalize('NFC'), lang).replace(/\s+/g, ' ').trim())
