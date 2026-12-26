import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { fromBase64 } from '../lib/avatar'

/** Foydalanuvchining Telegram profil rasmi. Faqat saytga kirganlarga ko'rinadi */
export const avatar = new Hono<AppEnv>()
avatar.use('*', requireRole())

avatar.get('/:id', async (c) => {
  const id = Number(c.req.param('id'))
  if (!Number.isInteger(id) || id <= 0) return c.json({ error: 'not_found' }, 404)
  const row = await c.env.DB.prepare(`SELECT mime, data_b64 FROM user_photos WHERE user_id = ?1`).bind(id).first<{ mime: string; data_b64: string }>()
  if (!row) return c.json({ error: 'not_found' }, 404)
  return new Response(fromBase64(row.data_b64), {
    headers: {
      'content-type': row.mime === 'image/png' ? 'image/png' : 'image/jpeg',
      // Manzildagi ?v= rasm almashganda o'zgaradi, shuning uchun uzoq kesh xavfsiz
      'cache-control': 'private, max-age=604800, immutable',
      'x-content-type-options': 'nosniff',
    },
  })
})
