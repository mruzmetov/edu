import type { Context, MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { Env } from '../env'
import type { Role } from '../../../shared/types'
import { randomToken, sha256 } from './crypto'
import { avatarUrl } from './avatar'

export const SESSION_COOKIE = 'ixt_session'

/** Kirish muddati (soat), kirilgan paytdan hisoblanadi: muddat tugagach Telegram orqali qaytadan kiriladi */
export const SESSION_HOURS = { admin: 12, teacher: 6, student: 3 } as const

/**
 * Sessiya hali amaldami (SQL sharti; s: sessions, u: users, ?now: ISO vaqt). Yaratilgan vaqt va hozirgi rol bo'yicha:
 * muddat uzunroq bo'lgan paytda ochilgan eski sessiyalar ham, roli o'zgargan foydalanuvchi ham shu qoidaga tushadi.
 */
export const sessionAlive = (now: string) =>
  `s.expires_at > ${now} AND julianday(s.created_at) > julianday(${now}) - (CASE u.role WHEN 'admin' THEN ${SESSION_HOURS.admin} WHEN 'teacher' THEN ${SESSION_HOURS.teacher} ELSE ${SESSION_HOURS.student} END) / 24.0`

export interface SessionUser {
  id: number
  telegramId: number
  firstName: string
  lastName: string | null
  username: string | null
  role: Exclude<Role, 'guest'>
  locale: 'uz' | 'ru'
  /** Telegram profil rasmi (sayt ichidagi manzil); rasm yo'q bo'lsa null */
  avatarUrl?: string | null
  /** Rasm oxirgi tekshirilgan vaqt: mijozga yuborilmaydi */
  photoCheckedAt?: string | null
}

export type AppEnv = { Bindings: Env; Variables: { user: SessionUser | null } }

export async function createSession(c: Context<AppEnv>, userId: number, role: SessionUser['role']) {
  const token = randomToken(32)
  const expires = new Date(Date.now() + SESSION_HOURS[role] * 3_600_000)
  await c.env.DB.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at, user_agent) VALUES (?1, ?2, ?3, ?4)`,
  )
    .bind(await sha256(token), userId, expires.toISOString(), c.req.header('user-agent')?.slice(0, 200) ?? null)
    .run()
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    expires,
  })
}

export async function destroySession(c: Context<AppEnv>) {
  const token = getCookie(c, SESSION_COOKIE)
  if (token) await c.env.DB.prepare(`DELETE FROM sessions WHERE token_hash = ?1`).bind(await sha256(token)).run()
  deleteCookie(c, SESSION_COOKIE, { path: '/' })
}

/** Joriy sessiyadan boshqa hammasini yopadi (boshqa qurilmalardan chiqish). Yopilgan sessiyalar sonini qaytaradi */
export async function destroyOtherSessions(c: Context<AppEnv>, userId: number): Promise<number> {
  const token = getCookie(c, SESSION_COOKIE)
  const current = token ? await sha256(token) : ''
  const r = await c.env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?1 AND token_hash <> ?2`).bind(userId, current).run()
  return r.meta.changes ?? 0
}

/** Muddati o'tgan sessiyalarni o'chiradi (cron chaqiradi) */
export async function purgeExpiredSessions(db: D1Database, now = new Date()): Promise<number> {
  const r = await db
    .prepare(`DELETE FROM sessions WHERE token_hash NOT IN (SELECT s.token_hash FROM sessions s JOIN users u ON u.id = s.user_id WHERE ${sessionAlive('?1')})`)
    .bind(now.toISOString()).run()
  return r.meta.changes ?? 0
}

/** Har bir so'rovda cookie bo'yicha foydalanuvchini aniqlaydi (bitta D1 o'qish) */
export const loadUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('user', null)
  const token = getCookie(c, SESSION_COOKIE)
  if (token) {
    const row = await c.env.DB.prepare(
      `SELECT u.id, u.telegram_id, u.first_name, u.last_name, u.username, u.role, u.locale, u.photo_v, u.photo_checked_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?1 AND ${sessionAlive('?2')} AND u.is_blocked = 0`,
    )
      .bind(await sha256(token), new Date().toISOString())
      .first<Record<string, unknown>>()
    if (row) {
      c.set('user', {
        id: row.id as number,
        telegramId: row.telegram_id as number,
        firstName: row.first_name as string,
        lastName: (row.last_name as string | null) ?? null,
        username: (row.username as string | null) ?? null,
        role: row.role as SessionUser['role'],
        locale: row.locale as SessionUser['locale'],
        avatarUrl: avatarUrl(row.id as number, row.photo_v as string | null),
        photoCheckedAt: (row.photo_checked_at as string | null) ?? null,
      })
    }
  }
  await next()
}

export function requireRole(...roles: SessionUser['role'][]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = c.get('user')
    if (!user) return c.json({ error: 'unauthorized' }, 401)
    if (roles.length > 0 && !roles.includes(user.role)) return c.json({ error: 'forbidden' }, 403)
    await next()
  }
}
