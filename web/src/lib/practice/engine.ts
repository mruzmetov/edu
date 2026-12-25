import { NEW_LETTERS, isNewLetter, toOld } from '../../../../shared/alphabet'
import { fixApostrophes, isLetterOf, isTypable } from '../../../../shared/languages'
import { addLetters, isLetter, typable, type LetterStats } from '../../../../shared/practice'
import { baseChar, shiftedCharOf, type KeyboardLayout } from './keyboards'

/** Mashq mantig'i: sof funksiyalar (React'siz), shuning uchun to'liq testlanadi */

export type Random = () => number

export function shuffled<T>(items: readonly T[], random: Random = Math.random): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const pick = <T>(items: T[], random: Random): T => items[Math.floor(random() * items.length)]

// ---------- Tanlash ----------
export interface Choice {
  /** Bosiladigan variantlar; to'g'risi bitta */
  options: { text: string; right: boolean }[]
  /** To'liq to'g'ri javob (yangi yozuvda) */
  answer: string
  /** Statistikaga yoziladigan harflar */
  letters: string[]
}
export interface GapChoice extends Choice {
  before: string
  after: string
}

/** Tushgan harf: so'zdagi yangi harflardan bittasi yashiriladi */
export function gapChoice(word: string, random: Random = Math.random): GapChoice {
  const chars = [...word]
  const at = pick(
    chars.flatMap((c, i) => (isNewLetter(c) ? [i] : [])),
    random,
  )
  const hidden = chars[at].toLowerCase()
  return {
    before: chars.slice(0, at).join(''),
    after: chars.slice(at + 1).join(''),
    options: NEW_LETTERS.map((l) => ({ text: chars[at] === hidden ? l : l.toUpperCase(), right: l === hidden })),
    answer: word,
    letters: [hidden],
  }
}

/** Xatoni topish: yangi harfi bor so'zlardan bittasi eski yozuvda ko'rsatiladi */
export function spotChoice(sentence: string, random: Random = Math.random): Choice {
  const words = sentence.split(' ')
  const at = pick(
    words.flatMap((w, i) => ([...w].some(isNewLetter) ? [i] : [])),
    random,
  )
  return {
    options: words.map((w, i) => ({ text: i === at ? toOld(w) : w, right: i === at })),
    answer: words[at].replace(/[.,?!:;]+$/, ''),
    letters: [...new Set([...words[at].toLowerCase()].filter(isNewLetter))],
  }
}

// ---------- Yozish ----------
/** Uzoq to'xtash tezlikni buzmasin: bosishlar orasidagi vaqt ko'pi bilan shuncha hisoblanadi (ms) */
export const IDLE_CAP_MS = 5_000

export interface TypingState {
  line: number
  pos: number
  /** Joriy belgida ketma-ket xato bosishlar */
  misses: number
  /** Terilgan belgilar va ulardan birinchi bosishda to'g'risi */
  typed: number
  ok: number
  activeMs: number
  lastAt: number | null
  letters: LetterStats
  done: boolean
}
export const newTyping = (): TypingState => ({ line: 0, pos: 0, misses: 0, typed: 0, ok: 0, activeMs: 0, lastAt: null, letters: {}, done: false })

export const wantedChar = (lines: string[][], s: TypingState): string | undefined => (s.done ? undefined : lines[s.line]?.[s.pos])
/** caps: bosh harf o'z holicha qoladi (Shift bilan yozish), aks holda katta-kichik farqlanmaydi */
export const toLines = (items: string[], caps = false): string[][] => items.map((i) => (caps ? [...i] : typable(i)))

/** Bitta bosish. Xato bosilsa kursor joyida turadi: haqiqiy aniqlik faqat birinchi bosishdan hisoblanadi */
export function pressKey(lines: string[][], s: TypingState, char: string, now: number): TypingState {
  const want = wantedChar(lines, s)
  if (want === undefined) return s
  const timed = { ...s, lastAt: now, activeMs: s.activeMs + (s.lastAt === null ? 0 : Math.min(Math.max(0, now - s.lastAt), IDLE_CAP_MS)) }
  if (char !== want) return { ...timed, misses: s.misses + 1 }
  const first = s.misses === 0
  const lastChar = s.pos + 1 >= lines[s.line].length
  return {
    ...timed,
    misses: 0,
    typed: s.typed + 1,
    ok: s.ok + (first ? 1 : 0),
    // Harf hisobi kichik harfda: "A" va "a" bitta tugma
    letters: isLetter(want.toLowerCase()) ? addLetters(structuredClone(s.letters), { [want.toLowerCase()]: [first ? 1 : 0, 1] }) : s.letters,
    line: lastChar ? s.line + 1 : s.line,
    pos: lastChar ? 0 : s.pos + 1,
    done: lastChar && s.line + 1 >= lines.length,
  }
}

/** So'z/daqiqa (5 belgi = 1 so'z); boshida juda qisqa vaqt bo'yicha yolg'on tezlik ko'rsatilmaydi */
export const liveWpm = (s: TypingState): number | null => (s.activeMs >= 2_000 ? Math.round(s.typed / 5 / (s.activeMs / 60_000)) : null)

/**
 * Jismoniy klaviaturadan kelgan bosishni belgiga aylantiradi. Kompyuterda yangi alifbo klaviaturasi o'rnatilgan bo'lsa
 * harfning o'zi keladi; o'rnatilmagan bo'lsa (inglizcha, ruscha) tanlangan tartib ishlaydi: hech narsa o'rnatish shart emas.
 * want: hozir kerak bo'lgan belgi. Bitta tugma ikki ma'noli bo'lishi mumkin (masalan Shift + ; ham "Ö", ham ":"): shunda
 * matn kutayotgani olinadi.
 */
export function charFromKey(e: { key: string; code: string; shiftKey?: boolean }, layout: KeyboardLayout, want?: string | null): string | null {
  if ([...e.key].length !== 1) return null
  const { lang } = layout
  // İ va ı (turkcha klaviatura) oddiy i bo'ladi; har xil apostroflar shu tildagisiga keladi
  const key = fixApostrophes(e.key.toLowerCase().replace(/\u0307/g, '').replace('ı', 'i'), lang)
  const mapped = layout.keys[e.code]
  const shifted = e.shiftKey ? shiftedCharOf(layout, e.code) : undefined
  if (want && (key === want || shifted === want || mapped === want)) return want
  const base = baseChar(e.code)
  if (mapped && (e.key.toLowerCase() === base || !isTypable(lang, key))) return shifted ?? mapped
  if (isTypable(lang, key)) return key
  return isTypable(lang, base) ? base : /^\p{L}$/u.test(key) ? key : null
}

/**
 * Bosh harfi farqlanadigan bosqich uchun: harf Shift (yoki Caps Lock) bilan bosilgan bo'lsa katta qaytadi.
 * Tugmaning o'zi harf bo'lsa kompyuter bergan ko'rinishiga qaraladi, belgi tugmasi bo'lsa ([ o'rnidagi Ğ) Shift holatiga.
 */
export function casedCharFromKey(e: { key: string; code: string; shiftKey?: boolean; capsLock?: boolean }, layout: KeyboardLayout, want?: string | null): string | null {
  const char = charFromKey(e, layout, want?.toLowerCase())
  if (!char || !isLetterOf(layout.lang, char)) return char
  const cased = e.key.toLowerCase() !== e.key.toUpperCase()
  const upper = cased ? e.key === e.key.toUpperCase() : !!e.shiftKey !== !!e.capsLock
  return upper ? char.toUpperCase() : char
}
