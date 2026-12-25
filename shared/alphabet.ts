/**
 * Yangi o'zbek lotin alifbosi (O'RQ-1184, 21.10.2026; 22.04.2027 dan amalda): harflar, tartib va eski yozuvga o'girish.
 * Mazmun faqat YANGI yozuvda saqlanadi, amaldagi (eski) shakl shu yerda hosil qilinadi: ikki matn bir-biridan uzoqlashib ketmaydi.
 */

/** Qonundagi tartib: S, Ş, Ç, T. Oxirida tutuq belgisi */
export const ALPHABET = ['A', 'B', 'D', 'E', 'F', 'G', 'Ğ', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'Ö', 'P', 'Q', 'R', 'S', 'Ş', 'Ç', 'T', 'U', 'V', 'X', 'Y', 'Z', 'ʼ'] as const

/** Shakli o'zgargan to'rt harf */
export const NEW_LETTERS = ['ş', 'ç', 'ö', 'ğ'] as const
export type NewLetter = (typeof NEW_LETTERS)[number]

const OLD: Record<NewLetter, string> = { ş: 'sh', ç: 'ch', ö: 'oʻ', ğ: 'gʻ' }
export const CYRILLIC: Record<NewLetter, string> = { ş: 'ш', ç: 'ч', ö: 'ў', ğ: 'ғ' }

export const isNewLetter = (c: string): c is NewLetter => (NEW_LETTERS as readonly string[]).includes(c.toLowerCase())

const isUpper = (c: string | undefined) => !!c && c !== c.toLowerCase()

/** Yangi yozuvdan amaldagi yozuvga: "Şahar" -> "Shahar", "ŞAHAR" -> "SHAHAR" */
export function toOld(text: string): string {
  const chars = [...text]
  return chars
    .map((c, i) => {
      if (!isNewLetter(c)) return c
      const old = OLD[c.toLowerCase() as NewLetter]
      if (!isUpper(c)) return old
      // So'z butunlay katta harfda bo'lsa ikkala belgi ham katta: qo'shni harfga qaraladi
      const caps = isUpper(chars[i + 1]) || (isUpper(chars[i - 1]) && !/\p{L}/u.test(chars[i + 1] ?? ''))
      return caps ? old.toUpperCase() : old[0].toUpperCase() + old.slice(1)
    })
    .join('')
}

const APOSTROPHES = /[\u0027\u0060\u00B4\u2018\u2019\u02BB\u02BC]/g

/** Har xil apostroflar bitta tutuq belgisiga (ʼ), rumincha ș turkcha ş ga, birikma belgilar bitta belgiga keladi */
export const normalizeText = (text: string): string =>
  text.normalize('NFC').replace(/ș/g, 'ş').replace(/Ș/g, 'Ş').replace(APOSTROPHES, 'ʼ').replace(/\s+/g, ' ').trim()

/**
 * Amaldagi yozuvdan yangisiga (muharrirdagi yordamchi tugma). Yakuniy tekshiruv odamniki:
 * "Isʼhoq" kabi so'zlarda s va h alohida tovush, ular ajratib yozilgani uchun o'zgarmaydi.
 */
export function toNew(text: string): string {
  return normalizeText(text)
    .replace(/oʼ/g, 'ö')
    .replace(/Oʼ/g, 'Ö')
    .replace(/gʼ/g, 'ğ')
    .replace(/Gʼ/g, 'Ğ')
    .replace(/sh/g, 'ş')
    .replace(/S[hH]/g, 'Ş')
    .replace(/ch/g, 'ç')
    .replace(/C[hH]/g, 'Ç')
}

/** Matnda eski yozuv qolganga o'xshaydimi (muharrirda ogohlantirish uchun, taqiq emas) */
export const looksOld = (text: string): boolean => /sh|ch|[og]ʼ/i.test(normalizeText(text))
