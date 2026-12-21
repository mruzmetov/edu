import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { pickLocale } from '../lib/locale'
import { loadNotifications } from '../lib/notifications'

/** Header'dagi qo'ng'iroqcha uchun: bildirishnomalar ro'yxati va "o'qildi" belgisi */
export const notifications = new Hono<AppEnv>()
notifications.use('*', requireRole())

notifications.get('/', async (c) => {
  c.header('Cache-Control', 'no-store')
  return c.json(await loadNotifications(c.env.DB, c.get('user')!, pickLocale(c.req.query('lang'))))
})

/** Ro'yxat ochilganda chaqiriladi: shu paytgacha bo'lgan hammasi o'qilgan hisoblanadi */
notifications.post('/seen', async (c) => {
  const seenAt = new Date().toISOString()
  await c.env.DB.prepare(`UPDATE users SET notifications_seen_at = ?2 WHERE id = ?1`).bind(c.get('user')!.id, seenAt).run()
  return c.json({ ok: true, seenAt })
})
