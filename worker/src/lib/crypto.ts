const encoder = new TextEncoder()

export function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function sha256(value: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
}

/** URL va Telegram start parametri uchun xavfsiz tasodifiy token ([A-Za-z0-9_-]) */
export function randomToken(bytes = 24): string {
  const arr = crypto.getRandomValues(new Uint8Array(bytes))
  let bin = ''
  for (const b of arr) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Bir tekis taqsimlangan 6 xonali kod (rejection sampling) */
export function randomCode(digits = 6): string {
  const max = 10 ** digits
  const limit = Math.floor(0xffffffff / max) * max
  const buf = new Uint32Array(1)
  do crypto.getRandomValues(buf)
  while (buf[0] >= limit)
  return String(buf[0] % max).padStart(digits, '0')
}

/** Vaqtga bog'liq bo'lmagan satr taqqoslash */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
