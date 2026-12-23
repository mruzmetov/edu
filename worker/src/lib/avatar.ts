import type { Env } from '../env'

/**
 * Telegram profil rasmi. Telegram rasm havolasida bot tokeni bo'ladi, shuning uchun rasm
 * brauzerga to'g'ridan-to'g'ri berilmaydi: kirishda bir marta olinib, kichik nusxasi bazada saqlanadi
 * va /api/avatar/:id orqali ko'rsatiladi.
 */
const TG = 'https://api.telegram.org'
/** Shundan katta fayl saqlanmaydi (160 px rasm odatda 5-15 KB) */
const MAX_BYTES = 300_000
/** Rasm shu oraliqda qayta tekshiriladi (foydalanuvchi Telegramda rasmini almashtirgan bo'lishi mumkin) */
/** Telegram javob bermasa shuncha kutiladi (kirish osilib qolmasligi uchun) */
const TG_TIMEOUT_MS = 4000

export const PHOTO_TTL_MS = 7 * 86_400_000

export interface TgPhotoSize {
  file_id: string
  file_unique_id: string
  width: number
  height: number
}

/** Eng kichik, lekin kamida 160 px li o'lcham; bo'lmasa eng kattasi */
export function pickPhoto(sizes: TgPhotoSize[] | undefined): TgPhotoSize | null {
  if (!sizes?.length) return null
  const sorted = [...sizes].sort((a, b) => a.width - b.width)
  return sorted.find((s) => s.width >= 160) ?? sorted[sorted.length - 1]
}

export function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

export function fromBase64(b64: string): Uint8Array {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

/** Sayt ichidagi rasm manzili; v rasm almashganda brauzer keshini yangilaydi */
export function avatarUrl(userId: number, photoV: string | null | undefined): string | null {
  return photoV ? `/api/avatar/${userId}?v=${encodeURIComponent(photoV)}` : null
}

export type PhotoResult = 'updated' | 'same' | 'none' | 'skipped' | 'error'

/**
 * Foydalanuvchining Telegram rasmini tekshiradi va o'zgargan bo'lsa saqlaydi.
 * Foydalanuvchi rasmini yashirgan yoki rasmi yo'q bo'lsa, saqlangan nusxa o'chiriladi ('none').
 * Xato kirishga xalaqit bermasligi uchun hech qachon istisno tashlamaydi.
 */
export async function refreshPhoto(env: Pick<Env, 'DB' | 'TELEGRAM_BOT_TOKEN'>, userId: number, telegramId: number, fetcher: typeof fetch = fetch): Promise<PhotoResult> {
  const token = env.TELEGRAM_BOT_TOKEN
  if (!token) return 'skipped'
  const db = env.DB
  const now = new Date().toISOString()
  try {
    const api = async <T>(method: string, body: unknown): Promise<T | null> => {
      const r = await fetcher(`${TG}/bot${token}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(TG_TIMEOUT_MS) })
      const j = (await r.json().catch(() => null)) as { ok?: boolean; result?: T } | null
      return j?.ok ? (j.result ?? null) : null
    }
    const photos = await api<{ photos?: TgPhotoSize[][] }>('getUserProfilePhotos', { user_id: telegramId, limit: 1 })
    if (!photos) return 'error'
    const size = pickPhoto(photos.photos?.[0])
    if (!size) {
      await db.batch([
        db.prepare(`DELETE FROM user_photos WHERE user_id = ?1`).bind(userId),
        db.prepare(`UPDATE users SET photo_v = NULL, photo_checked_at = ?2 WHERE id = ?1`).bind(userId, now),
      ])
      return 'none'
    }
    const current = await db.prepare(`SELECT photo_v FROM users WHERE id = ?1`).bind(userId).first<{ photo_v: string | null }>()
    if (current?.photo_v === size.file_unique_id) {
      await db.prepare(`UPDATE users SET photo_checked_at = ?2 WHERE id = ?1`).bind(userId, now).run()
      return 'same'
    }
    const file = await api<{ file_path?: string }>('getFile', { file_id: size.file_id })
    if (!file?.file_path) return 'error'
    const res = await fetcher(`${TG}/file/bot${token}/${file.file_path}`, { signal: AbortSignal.timeout(TG_TIMEOUT_MS) })
    if (!res.ok) return 'error'
    const buf = await res.arrayBuffer()
    if (buf.byteLength === 0 || buf.byteLength > MAX_BYTES) return 'error'
    const mime = /\.png$/i.test(file.file_path) ? 'image/png' : 'image/jpeg'
    await db.batch([
      db
        .prepare(`INSERT INTO user_photos (user_id, mime, data_b64) VALUES (?1, ?2, ?3) ON CONFLICT (user_id) DO UPDATE SET mime = excluded.mime, data_b64 = excluded.data_b64`)
        .bind(userId, mime, toBase64(buf)),
      db.prepare(`UPDATE users SET photo_v = ?2, photo_checked_at = ?3 WHERE id = ?1`).bind(userId, size.file_unique_id, now),
    ])
    return 'updated'
  } catch {
    return 'error'
  }
}
