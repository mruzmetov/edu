/** Sertifikat kodi va ism qoidalari (sof funksiyalar: testlanadi) */

// O'xshash belgilar yo'q (I, O, 0, 1): kodni qo'lda terish va o'qish oson
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const CODE_PATTERN = /^ZE-[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/

/** Tasodifiy kod: ZE-XXXXX-XXXXX (50 bit) */
export function newCertificateCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  const chars = Array.from(bytes, (b) => ALPHABET[b & 31]).join('')
  return `ZE-${chars.slice(0, 5)}-${chars.slice(5)}`
}

/** Foydalanuvchi kiritgan kodni yagona ko'rinishga keltiradi; noto'g'ri bo'lsa null */
export function normalizeCode(input: string | undefined | null): string | null {
  const s = (input ?? '').trim().toUpperCase()
  return CODE_PATTERN.test(s) ? s : null
}

/**
 * Sertifikatdagi ism: 2–80 belgi, kamida ikkita harf, faqat harf, bo'shliq, nuqta, tire va apostrof.
 * Ortiqcha bo'shliqlar olib tashlanadi. Yaroqsiz bo'lsa null.
 */
export function cleanFullName(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const s = input
    .normalize('NFC')
    .replace(/[\u2018\u2019\u02BB\u02BC`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
  if (s.length < 2 || s.length > 80) return null
  if (!/^[\p{L}\p{M}' .-]+$/u.test(s)) return null
  if ((s.match(/\p{L}/gu) ?? []).length < 2) return null
  return s
}
