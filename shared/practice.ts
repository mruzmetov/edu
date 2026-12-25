import { NEW_LETTERS, isNewLetter } from './alphabet'
import { DEFAULT_LANGUAGE, LANGUAGES, LANGUAGE_IDS, isLanguage, isLetterOf, isTypable, normalizeFor, type LanguageId } from './languages'

/**
 * Mashq: darsning beshinchi qismi. Bir necha bosqichdan iborat, har bosqichda qatorlar ro'yxati. Mashq bitta tilda
 * (alphabet), asosiysi yangi o'zbek lotini; gap, convert va spot eski yozuvga tayanadi, shuning uchun faqat unda bor.
 * Shu fayl server (tekshiruv, baholash) va brauzer (mashqni ko'rsatish) uchun umumiy: qoida ikki joyda farq qilmaydi.
 *
 * meet     harf bilan tanishuv. Qator: harf va unga misol so'zlar ("ş şahar quş"). Baholanmaydi
 * gap      tushgan harfni tanlash. Qator: yangi harfi bor bitta so'z
 * convert  eski yozuvda ko'rsatilgan so'zni yangi yozuvda terish. Qator: bitta so'z yoki qisqa ibora
 * spot     gapda eski yozuvda qolgan so'zni topish. Qator: gap (qaysi so'z eski bo'lishi har safar tasodifiy)
 * keys     tugmalarni o'rganish: yozib boriladi, kerakli tugma ko'rsatib turiladi
 * text     matn yozish: yordam faqat xatodan keyin chiqadi
 */
export const STEP_KINDS = ['meet', 'gap', 'convert', 'spot', 'keys', 'text'] as const
export type StepKind = (typeof STEP_KINDS)[number]

export interface PracticeStep {
  kind: StepKind
  items: string[]
  /**
   * Bosh harflar Shift bilan yozilsin (faqat yozish bosqichlarida). Telefonda Shift tugmasi yo'q, shuning uchun u yerda
   * bosh va kichik harf farqlanmaydi; topshiriqlar soni ikkalasida bir xil.
   */
  caps?: true
}

export interface Practice {
  v: 1
  alphabet: LanguageId
  steps: PracticeStep[]
}

export const LIMITS = { steps: 12, items: 40, itemLength: 200, totalChars: 6000 } as const

/** Javob tanlanadigan va terib yoziladigan bosqichlar */
export const isChoice = (kind: StepKind) => kind === 'gap' || kind === 'spot'
export const isTyping = (kind: StepKind) => kind === 'convert' || kind === 'keys' || kind === 'text'
export const isScored = (kind: StepKind) => kind !== 'meet'

const needsSpelling = (kind: StepKind) => kind === 'gap' || kind === 'convert' || kind === 'spot'
/** Shu tilda bor mashq turlari */
export const kindsFor = (lang: LanguageId): StepKind[] => STEP_KINDS.filter((k) => LANGUAGES[lang].spelling || !needsSpelling(k))
/** Biror mashq tilining harfi: statistika faqat harflar uchun yuritiladi */
export const isLetter = (c: string) => LANGUAGE_IDS.some((l) => isLetterOf(l, c))

/** Taqqoslash uchun: katta-kichik harf farq qilmaydi (ekran klaviaturasida katta harf yo'q). İ/ı turkcha qoida qo'llanmaydi */
export const typable = (text: string): string[] => [...text.toLowerCase()]

export type PracticeError = { ok: false; error: 'practice_invalid' | 'practice_no_task'; reason: string; step?: number; item?: number }

function itemProblem(kind: StepKind, item: string, lang: LanguageId): string | null {
  if (item.length > LIMITS.itemLength) return 'too_long'
  if (kind === 'meet') {
    const [letter, ...words] = item.split(' ')
    if ([...letter].length !== 1 || !isLetterOf(lang, letter.toLowerCase()) || words.length === 0) return 'meet_format'
    return words.every((w) => w.toLowerCase().includes(letter.toLowerCase())) ? null : 'meet_format'
  }
  if (isTyping(kind) && typable(item).some((c) => !isTypable(lang, c))) return 'char'
  if (needsSpelling(kind) && ![...item].some(isNewLetter)) return 'no_new_letter'
  if (kind === 'gap' && item.includes(' ')) return 'one_word'
  if (kind === 'spot' && item.split(' ').length < 2) return 'sentence'
  return null
}

/**
 * Formadan yoki fayldan kelgan mashqni tekshiradi va yagona ko'rinishga keltiradi.
 * Bo'sh qatorlar tashlanadi; bosqich qolmasa null (darsda mashq yo'q).
 */
export function parsePractice(raw: unknown): { ok: true; data: Practice | null } | PracticeError {
  if (raw == null) return { ok: true, data: null }
  const fail = (reason: string, step?: number, item?: number): PracticeError => ({ ok: false, error: 'practice_invalid', reason, step, item })
  const list = (raw as { steps?: unknown }).steps
  if (typeof raw !== 'object' || !Array.isArray(list)) return fail('format')
  const lang = (raw as { alphabet?: unknown }).alphabet ?? DEFAULT_LANGUAGE
  if (!isLanguage(lang)) return fail('language')
  if (list.length > LIMITS.steps) return fail('too_many_steps')
  const steps: PracticeStep[] = []
  let total = 0
  for (const [si, s] of (list as Partial<PracticeStep>[]).entries()) {
    if (!s || !STEP_KINDS.includes(s.kind as StepKind) || !Array.isArray(s.items)) return fail('format', si)
    const kind = s.kind as StepKind
    if (s.items.some((x) => typeof x !== 'string')) return fail('format', si)
    const items = s.items.map((x) => normalizeFor(x, lang)).filter(Boolean)
    if (items.length === 0) continue
    if (!kindsFor(lang).includes(kind)) return fail('kind_language', si)
    if (items.length > LIMITS.items) return fail('too_many_items', si)
    for (const [ii, item] of items.entries()) {
      const bad = itemProblem(kind, item, lang)
      if (bad) return fail(bad, si, ii)
      total += item.length
    }
    steps.push(s.caps === true && isTyping(kind) ? { kind, items, caps: true } : { kind, items })
  }
  if (total > LIMITS.totalChars) return fail('too_big')
  if (steps.length === 0) return { ok: true, data: null }
  // Faqat tanishuvdan iborat mashqni baholab bo'lmaydi
  if (!steps.some((s) => isScored(s.kind))) return { ok: false, error: 'practice_no_task', reason: 'no_task' }
  return { ok: true, data: { v: 1, alphabet: lang, steps } }
}

/** Bazadagi JSON: buzilgan yozuv sahifani yiqitmaydi, mashq yo'qdek ko'rinadi */
export function readPractice(json: unknown): Practice | null {
  if (typeof json !== 'string') return null
  try {
    const r = parsePractice(JSON.parse(json))
    return r.ok ? r.data : null
  } catch {
    return null
  }
}

/** Bosqichdagi topshiriqlar soni: tanlashda qatorlar, yozishda belgilar */
export const stepUnits = (s: PracticeStep): number => (isChoice(s.kind) ? s.items.length : isTyping(s.kind) ? s.items.reduce((n, i) => n + typable(i).length, 0) : 0)

/** Belgi va tarkib belgisi: o'quvchi mashq qilayotganda muallif uni o'zgartirsa, natija eski mazmun bilan baholanmaydi (FNV-1a) */
export function practiceRevision(p: Practice): string {
  let h = 0x811c9dc5
  for (const c of JSON.stringify(p.steps) + (p.alphabet === DEFAULT_LANGUAGE ? '' : p.alphabet)) {
    h ^= c.codePointAt(0)!
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

export type LetterStats = Record<string, [ok: number, all: number]>

/** Brauzer mashq oxirida yuboradigan natija: har baholanadigan bosqich uchun birinchi urinishda to'g'ri bajarilganlar soni */
export interface PracticeResult {
  rev: string
  /** Baholanadigan bosqichlar tartibida */
  ok: number[]
  /** Yozish bosqichlariga ketgan sof vaqt (soniya) va mashqning umumiy vaqti */
  typingSeconds: number
  seconds: number
  letters: LetterStats
}

/** Odam uddalay olmaydigan tezlik: 20 belgi/soniya = 240 so'z/daqiqa */
export const MAX_CHARS_PER_SEC = 20
/** Tanlash topshirig'iga eng kam vaqt (soniya) */
const MIN_ANSWER_SEC = 0.3

export interface PracticeScore {
  accuracy: number
  wpm: number | null
  letters: LetterStats
}

const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0

/**
 * Natijani baholaydi. Aniqlik = bosqichlar o'rtachasi (8 ta so'z tanlash 300 ta belgi yozish ostida yo'qolib ketmaydi).
 * Mashq brauzerda bajariladi, shuning uchun server har harfni ko'rmaydi: u faqat mazmunga mos kelmaydigan
 * (topshiriqdan ko'p javob) va odam uddalay olmaydigan tezlikdagi natijani rad etadi. Shu sababli sertifikat uchun
 * hal qiluvchi sinov serverda baholanadigan test bo'lishi kerak.
 */
export function scorePractice(p: Practice, r: Partial<PracticeResult>): PracticeScore | null {
  const scored = p.steps.filter((s) => isScored(s.kind))
  if (!Array.isArray(r.ok) || r.ok.length !== scored.length || !r.ok.every(isCount)) return null
  const units = scored.map(stepUnits)
  if (r.ok.some((n, i) => n > units[i])) return null
  const seconds = Number(r.seconds)
  const typing = Number(r.typingSeconds)
  if (!(seconds >= 0) || !(typing >= 0) || typing > seconds + 1) return null
  const chars = scored.reduce((n, s, i) => n + (isTyping(s.kind) ? units[i] : 0), 0)
  const answers = scored.reduce((n, s, i) => n + (isChoice(s.kind) ? units[i] : 0), 0)
  if (typing < chars / MAX_CHARS_PER_SEC || seconds < chars / MAX_CHARS_PER_SEC + answers * MIN_ANSWER_SEC) return null
  const accuracy = Math.round((r.ok.reduce((sum, n, i) => sum + n / units[i], 0) / scored.length) * 100)
  return {
    // 99,6% "100%" bo'lib ko'rinmasin: bitta xato ham bo'lsa 100 emas
    accuracy: accuracy === 100 && r.ok.some((n, i) => n < units[i]) ? 99 : accuracy,
    wpm: chars > 0 ? Math.round(chars / 5 / (typing / 60)) : null,
    letters: cleanLetters(r.letters, p.alphabet, chars + answers * LIMITS.itemLength),
  }
}

/** Harflar hisobi: faqat shu til harflari, musbat butun sonlar */
export function cleanLetters(input: unknown, lang: LanguageId, max = Number.MAX_SAFE_INTEGER): LetterStats {
  const out: LetterStats = {}
  if (!input || typeof input !== 'object') return out
  for (const [k, v] of Object.entries(input)) {
    if (!isLetterOf(lang, k) || !Array.isArray(v) || !isCount(v[0]) || !isCount(v[1]) || v[1] === 0 || v[0] > v[1] || v[1] > max) continue
    out[k] = [v[0], v[1]]
  }
  return out
}

export function addLetters(into: LetterStats, more: LetterStats): LetterStats {
  for (const [k, [ok, all]] of Object.entries(more)) {
    const cur = (into[k] ??= [0, 0])
    cur[0] += ok
    cur[1] += all
  }
  return into
}

/** Zaif harf: kamida 5 marta uchragan, kamida 2 marta xato qilingan va aniqligi 95% dan past (bitta tasodifiy bosish zaiflik emas). Eng zaifi birinchi, ko'pi bilan `limit` ta */
export function weakLetters(stats: LetterStats, limit = 4): { letter: string; accuracy: number; count: number }[] {
  return Object.entries(stats)
    .filter(([, [ok, all]]) => all >= 5 && all - ok >= 2 && ok / all < 0.95)
    .sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1] || b[1][1] - a[1][1])
    .slice(0, limit)
    .map(([letter, [ok, all]]) => ({ letter, accuracy: Math.round((ok / all) * 100), count: all }))
}

/**
 * Mashqdagi so'zlar (tinish belgisiz, takrorsiz): zaif harflar mashqi shulardan tuziladi. Bosh harfli so'z olinmaydi:
 * mashq kichik harfda tuziladi, ism va joy nomi esa xato yozilgandek ko'rinardi.
 * drills: so'zlar o'rniga tugma mashqlaridagi bo'laklar (birinchi darslarda hali so'z yo'q)
 */
export function practiceWords(p: Practice, drills = false): string[] {
  const words = p.steps
    .filter((s) => (s.kind === 'keys') === drills)
    .flatMap((s) => s.items.flatMap((i) => (s.kind === 'meet' ? i.split(' ').slice(1) : i.split(' '))))
    .filter((w) => w.slice(0, 1) === w.slice(0, 1).toLowerCase())
    .map((w) => w.toLowerCase().replace(/[^\p{L}ʼ'-]/gu, ''))
    .filter((w) => [...w].length >= 2 && [...w].every((c) => isLetterOf(p.alphabet, c)))
  return [...new Set(words)]
}

/** Zaif harflar mashqi: shu harflar ko'p uchraydigan so'zlardan ikki qator yozish. Ikkita ham so'z bo'lmasa null */
export function buildDrill(letters: string[], words: string[], lang: LanguageId = DEFAULT_LANGUAGE, random: () => number = Math.random): Practice | null {
  // Zaif harf bo'lmasa o'zbekchada yangi harflar mustahkamlanadi, boshqa tillarda o'tilgan so'zlar takrorlanadi
  const targets = letters.length ? letters : lang === DEFAULT_LANGUAGE ? [...NEW_LETTERS] : []
  const all = words.map((w) => ({ w, n: [...w].filter((c) => targets.includes(c)).length, r: random() })).sort((a, b) => b.n - a.n || a.r - b.r)
  const hits = all.filter((x) => x.n > 0)
  // Mos so'z ko'p bo'lsa har safar boshqasi chiqadi (eng mos 16 tadan 8 tasi); kam bo'lsa o'tilgan boshqa so'zlar bilan
  // to'ldiriladi, aks holda klaviatura kursini o'qiyotgan odamga (unda yangi harf yo'q) mashq umuman tuzilmasdi
  const chosen = hits.length >= 8 ? hits.slice(0, 16) : all.slice(0, 8)
  const ranked = chosen
    .sort((a, b) => a.r - b.r)
    .slice(0, 8)
    .map((x) => x.w)
  if (ranked.length < 2) return null
  const half = Math.ceil(ranked.length / 2)
  return { v: 1, alphabet: lang, steps: [{ kind: 'text', items: [ranked.slice(0, half).join(' '), ranked.slice(half).join(' ')].filter(Boolean) }] }
}
