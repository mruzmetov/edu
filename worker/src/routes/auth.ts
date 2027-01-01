import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { createSession, destroyOtherSessions, destroySession, requireRole, sessionAlive, type SessionUser } from '../lib/session'
import { cleanFullName } from '../lib/certificates'
import { deleteAccount } from '../lib/account'
import { randomToken, safeEqual, sha256 } from '../lib/crypto'
import { recordActivity } from './dashboard'
import { avatarUrl, PHOTO_TTL_MS, refreshPhoto } from '../lib/avatar'

/** Kirish so'rovi (deep link) amal qilish muddati */
const REQUEST_TTL_MS = 10 * 60_000
/**
 * Bir IP dan 10 daqiqada ruxsat etilgan kirish so'rovlari. Bitta Wi-Fi ortidagi butun sinf (30 o'quvchi, ba'zilari
 * havolani qayta so'raydi) bir vaqtda kira olishi kerak; chegara faqat jadvalni to'ldirib tashlashdan himoya qiladi.
 * Kodni topishga urinish alohida cheklangan (MAX_ATTEMPTS).
 */
export const MAX_REQUESTS_PER_IP = 60
/** Kodni kiritishga urinishlar soni */
export const MAX_ATTEMPTS = 5

export const auth = new Hono<AppEnv>()

export function isAdminTelegramId(list: string | undefined, telegramId: number): boolean {
  if (!list) return false
  return list
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .includes(String(telegramId))
}

auth.post('/telegram/start', async (c) => {
  const username = c.env.TELEGRAM_BOT_USERNAME
  if (!username) return c.json({ error: 'bot_not_configured' }, 503)

  const ip = c.req.header('cf-connecting-ip') ?? 'local'
  const ipHash = await sha256(`ip:${ip}`)
  const now = Date.now()
  const since = new Date(now - REQUEST_TTL_MS).toISOString()

  const recent = await c.env.DB.prepare(
    `SELECT COUNT(*) AS n FROM login_requests WHERE ip_hash = ?1 AND created_at > ?2`,
  )
    .bind(ipHash, since)
    .first<{ n: number }>()
  if ((recent?.n ?? 0) >= MAX_REQUESTS_PER_IP) return c.json({ error: 'rate_limited' }, 429)

  // Sayt tili (foydalanuvchi uni o'zi tanlagan bo'lsa yuboriladi): bot kirish kodini shu tilda yozadi va til hisobga saqlanadi
  const body = await c.req.json<{ lang?: unknown }>().catch(() => ({}) as { lang?: unknown })
  const lang = body.lang === 'ru' || body.lang === 'uz' ? body.lang : null

  const id = randomToken(24)
  const expiresAt = new Date(now + REQUEST_TTL_MS).toISOString()
  await c.env.DB.prepare(
    `INSERT INTO login_requests (id, ip_hash, created_at, expires_at, locale) VALUES (?1, ?2, ?3, ?4, ?5)`,
  )
    .bind(id, ipHash, new Date(now).toISOString(), expiresAt, lang)
    .run()

  // Eski yozuvlarni vaqti-vaqti bilan tozalash (cron kerak emas)
  if (Math.random() < 0.05) {
    c.executionCtx.waitUntil(
      c.env.DB.prepare(`DELETE FROM login_requests WHERE expires_at < ?1`)
        .bind(new Date(now - 86_400_000).toISOString())
        .run(),
    )
  }

  return c.json({ requestId: id, botUrl: `https://t.me/${username}?start=${id}`, expiresAt })
})

auth.post('/telegram/verify', async (c) => {
  const body = await c.req.json<{ requestId?: unknown; code?: unknown }>().catch(() => ({}) as Record<string, unknown>)
  const requestId = typeof body.requestId === 'string' ? body.requestId : ''
  const code = typeof body.code === 'string' ? body.code.replace(/\s/g, '') : ''
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(requestId) || !/^\d{6}$/.test(code)) {
    return c.json({ error: 'invalid_input' }, 400)
  }

  const nowIso = new Date().toISOString()
  const req = await c.env.DB.prepare(
    `SELECT id, telegram_id, code_hash, attempts, expires_at, consumed_at FROM login_requests WHERE id = ?1`,
  )
    .bind(requestId)
    .first<{ telegram_id: number | null; code_hash: string | null; attempts: number; expires_at: string; consumed_at: string | null }>()

  if (!req || req.consumed_at || req.expires_at <= nowIso) return c.json({ error: 'expired' }, 400)
  if (!req.code_hash || !req.telegram_id) return c.json({ error: 'code_not_sent' }, 400)
  if (req.attempts >= MAX_ATTEMPTS) return c.json({ error: 'too_many_attempts' }, 429)

  // Urinishni avval hisoblaymiz: parallel so'rovlar bilan limitni chetlab o'tib bo'lmaydi
  const bumped = await c.env.DB.prepare(
    `UPDATE login_requests SET attempts = attempts + 1 WHERE id = ?1 AND attempts < ?2 AND consumed_at IS NULL`,
  )
    .bind(requestId, MAX_ATTEMPTS)
    .run()
  if (!bumped.meta.changes) return c.json({ error: 'too_many_attempts' }, 429)

  const ok = safeEqual(await sha256(`${requestId}:${code}`), req.code_hash)
  if (!ok) {
    return c.json({ error: 'wrong_code', attemptsLeft: Math.max(0, MAX_ATTEMPTS - req.attempts - 1) }, 400)
  }

  const consumed = await c.env.DB.prepare(
    `UPDATE login_requests SET consumed_at = ?2 WHERE id = ?1 AND consumed_at IS NULL`,
  )
    .bind(requestId, nowIso)
    .run()
  if (!consumed.meta.changes) return c.json({ error: 'expired' }, 400)

  const promote = isAdminTelegramId(c.env.ADMIN_TELEGRAM_IDS, req.telegram_id)
  const user = await c.env.DB.prepare(
    `UPDATE users SET last_login_at = ?2, role = CASE WHEN ?3 = 1 THEN 'admin' ELSE role END
     WHERE telegram_id = ?1 AND is_blocked = 0
     RETURNING id, first_name, last_name, username, role, locale`,
  )
    .bind(req.telegram_id, nowIso, promote ? 1 : 0)
    .first<Record<string, unknown>>()
  if (!user) return c.json({ error: 'blocked' }, 403)

  await createSession(c, user.id as number, user.role as SessionUser['role'])
  // Telegram profil rasmi: kirishda bir marta olinadi. Xato kirishga xalaqit bermaydi, sekin javob esa
  // kirishni 3 soniyadan ortiq ushlab turmaydi (rasm fonda olinib, keyingi sahifa ochilishida ko'rinadi).
  const photoJob = refreshPhoto(c.env, user.id as number, req.telegram_id)
  try {
    c.executionCtx.waitUntil(photoJob)
  } catch {
    // ExecutionContext yo'q muhit (testlar): kutish quyida
  }
  await Promise.race([photoJob, new Promise((resolve) => setTimeout(resolve, 3000))])
  const photo = await c.env.DB.prepare(`SELECT photo_v FROM users WHERE id = ?1`).bind(user.id).first<{ photo_v: string | null }>()
  return c.json({
    user: {
      id: user.id,
      firstName: user.first_name,
      lastName: user.last_name,
      username: user.username,
      role: user.role,
      locale: user.locale,
      avatarUrl: avatarUrl(user.id as number, photo?.photo_v),
    },
  })
})

/**
 * admin.trymerge.uz dagi "Adminni ochish": u yerga kirgan egasi kod so'ralmasdan o'tadi. Ruxsat bir martalik va 60 soniyalik,
 * Cloudflare hisobi ichidagi ulanish orqali tekshiriladi. Faqat ADMIN_TELEGRAM_IDS dagi, roli admin bo'lgan hisob ochiladi.
 */
auth.get('/trymerge', async (c) => {
  const ok = !!c.env.TRYMERGE && (await c.env.TRYMERGE.redeem('zinnuraxon-edu', c.req.query('t') ?? '').catch((e) => { console.error('trymerge ruxsati:', String(e)); return false }))
  if (ok) {
    const { results } = await c.env.DB.prepare(`SELECT id, telegram_id FROM users WHERE role = 'admin' AND is_blocked = 0 ORDER BY id`).all<{ id: number; telegram_id: number }>()
    const user = results.find((u) => isAdminTelegramId(c.env.ADMIN_TELEGRAM_IDS, u.telegram_id))
    if (user) {
      await c.env.DB.prepare(`UPDATE users SET last_login_at = ?2 WHERE id = ?1`).bind(user.id, new Date().toISOString()).run()
      await createSession(c, user.id, 'admin')
    }
  }
  c.header('Cache-Control', 'no-store')
  return c.redirect('/admin', 303) // ruxsat eskirgan bo'lsa ham shu yerga: sessiya bo'lmasa sayt o'zi kirishni so'raydi
})

auth.get('/me', (c) => {
  const u = c.get('user')
  c.header('Cache-Control', 'no-store')
  if (!u) return c.json({ user: null })
  c.executionCtx.waitUntil(recordActivity(c.env.DB, u.id))
  // Rasm eskirgan bo'lsa fonda yangilanadi (foydalanuvchi Telegramda rasmini almashtirgan bo'lishi mumkin)
  if (!u.photoCheckedAt || Date.now() - Date.parse(u.photoCheckedAt) > PHOTO_TTL_MS) {
    c.executionCtx.waitUntil(refreshPhoto(c.env, u.id, u.telegramId))
  }
  const { telegramId: _t, photoCheckedAt: _p, ...pub } = u
  return c.json({ user: pub })
})

/** Saytda til almashtirilganda: eslatmalar va bot xabarlari shu tilda keladi */
auth.post('/locale', requireRole(), async (c) => {
  const body = await c.req.json<{ locale?: unknown }>().catch(() => ({}) as { locale?: unknown })
  if (body.locale !== 'uz' && body.locale !== 'ru') return c.json({ error: 'invalid_input' }, 400)
  await c.env.DB.prepare(`UPDATE users SET locale = ?2 WHERE id = ?1`).bind(c.get('user')!.id, body.locale).run()
  return c.json({ locale: body.locale })
})

// ---------- Profil ----------

/** Profil sahifasi uchun: ism, til, eslatmalar holati va ochiq sessiyalar soni */
auth.get('/profile', requireRole(), async (c) => {
  const u = c.get('user')!
  c.header('Cache-Control', 'no-store')
  const row = await c.env.DB.prepare(
    `SELECT first_name, last_name, username, locale, reminders_off, created_at,
            (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND ${sessionAlive('?2')}) AS sessions
     FROM users u WHERE id = ?1`,
  )
    .bind(u.id, new Date().toISOString())
    .first<Record<string, unknown>>()
  if (!row) return c.json({ error: 'not_found' }, 404)
  return c.json({
    profile: {
      firstName: row.first_name,
      lastName: row.last_name ?? null,
      username: row.username ?? null,
      locale: row.locale,
      role: u.role,
      remindersOff: !!row.reminders_off,
      sessions: Number(row.sessions) || 1,
      createdAt: row.created_at,
      // Hisobni saytdan faqat o'quvchi o'chira oladi: o'qituvchi va admin hisobiga kurslar bog'langan
      canDelete: u.role === 'student',
    },
  })
})

/** Ismni o'zgartirish. Shundan keyin Telegramdagi ism kirishda uni qayta yozmaydi */
auth.put('/profile', requireRole(), async (c) => {
  const body = await c.req.json<{ firstName?: unknown; lastName?: unknown }>().catch(() => ({}) as { firstName?: unknown; lastName?: unknown })
  const first = cleanFullName(body.firstName)
  const lastRaw = typeof body.lastName === 'string' ? body.lastName.trim() : ''
  const last = lastRaw ? cleanFullName(lastRaw) : null
  if (!first || first.length > 60 || (lastRaw && (!last || last.length > 60))) return c.json({ error: 'invalid_name' }, 400)
  await c.env.DB.prepare(`UPDATE users SET first_name = ?2, last_name = ?3, name_edited = 1 WHERE id = ?1`).bind(c.get('user')!.id, first, last).run()
  return c.json({ firstName: first, lastName: last })
})

/** Telegram eslatmalarini o'chirish yoki yoqish (botdagi /stop va /resume bilan bir xil belgi) */
auth.post('/reminders', requireRole(), async (c) => {
  const body = await c.req.json<{ off?: unknown }>().catch(() => ({}) as { off?: unknown })
  if (typeof body.off !== 'boolean') return c.json({ error: 'invalid_input' }, 400)
  await c.env.DB.prepare(`UPDATE users SET reminders_off = ?2 WHERE id = ?1`).bind(c.get('user')!.id, body.off ? 1 : 0).run()
  return c.json({ remindersOff: body.off })
})

/** Boshqa qurilmalardan chiqish: joriy sessiya qoladi */
auth.post('/sessions/revoke-others', requireRole(), async (c) => {
  const closed = await destroyOtherSessions(c, c.get('user')!.id)
  return c.json({ closed })
})

/**
 * Hisobni o'chirish. Tasdiq sifatida { confirm: "DELETE" } yuboriladi (tasodifiy so'rov o'chirib yubormasin).
 * Faqat o'quvchi uchun; to'lov yozuvi bo'lsa hisob o'chirilmaydi, shaxsiy ma'lumotlardan tozalanadi (lib/account.ts).
 */
auth.delete('/account', requireRole(), async (c) => {
  const u = c.get('user')!
  const body = await c.req.json<{ confirm?: unknown }>().catch(() => ({}) as { confirm?: unknown })
  if (body.confirm !== 'DELETE') return c.json({ error: 'confirm_required' }, 400)
  if (u.role !== 'student') return c.json({ error: 'staff_account' }, 403)
  const result = await deleteAccount(c.env.DB, u.id)
  await destroySession(c)
  return c.json({ ok: true, result })
})

auth.post('/logout', async (c) => {
  await destroySession(c)
  return c.json({ ok: true })
})
