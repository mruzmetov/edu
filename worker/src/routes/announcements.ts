import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'

/** Admin e'lonlari: yozilgach, tanlangan auditoriyaning qo'ng'iroqchasida 30 kun ko'rinadi */
export const announcements = new Hono<AppEnv>()
announcements.use('*', requireRole('admin'))

export const AUDIENCES = ['all', 'students', 'teachers'] as const
const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, max) : '')

announcements.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT id, title, body, title_ru, body_ru, audience, created_at FROM announcements ORDER BY id DESC LIMIT 100`).all()
  return c.json({ data: results })
})

announcements.post('/', async (c) => {
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>)
  const title = clean(b.title, 120)
  if (!title) return c.json({ error: 'title_required' }, 400)
  const audience = (AUDIENCES as readonly string[]).includes(String(b.audience)) ? String(b.audience) : 'all'
  // Ruscha matn ixtiyoriy: bo'lmasa rus tilidagi foydalanuvchiga ham o'zbekchasi ko'rsatiladi
  const row = await c.env.DB.prepare(`INSERT INTO announcements (title, body, audience, created_by, created_at, title_ru, body_ru) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) RETURNING id`)
    .bind(title, clean(b.body, 600) || null, audience, c.get('user')!.id, new Date().toISOString(), clean(b.title_ru, 120) || null, clean(b.body_ru, 600) || null)
    .first()
  return c.json({ data: row }, 201)
})

announcements.delete('/:id', async (c) => {
  const res = await c.env.DB.prepare(`DELETE FROM announcements WHERE id = ?1`).bind(Number(c.req.param('id'))).run()
  return res.meta.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})
