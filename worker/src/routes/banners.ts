import { Hono } from 'hono'
import type { Env } from '../env'
import type { Banner } from '../../../shared/types'
import { localized, pickLocale } from '../lib/locale'

export const banners = new Hono<{ Bindings: Env }>()

banners.get('/', async (c) => {
  const placement = c.req.query('placement') === 'login' ? 'login' : 'hero'
  const locale = pickLocale(c.req.query('lang'))
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM banners
     WHERE placement = ?1 AND is_active = 1
       AND (starts_at IS NULL OR starts_at <= datetime('now'))
       AND (ends_at IS NULL OR ends_at > datetime('now'))
     ORDER BY sort_order, id LIMIT 10`,
  )
    .bind(placement)
    .all<Record<string, unknown>>()

  const data: Banner[] = results.map((row) => ({
    id: row.id as number,
    badge: localized(row, 'badge', locale),
    title: localized(row, 'title', locale) ?? '',
    subtitle: localized(row, 'subtitle', locale),
    cta: localized(row, 'cta', locale),
    linkUrl: (row.link_url as string | null) ?? null,
    imageUrl: (row.image_url as string | null) ?? null,
  }))

  // Bannerlar kam o'zgaradi: edge keshida 60 soniya saqlanadi (bepul limitni tejaydi)
  c.header('Cache-Control', 'public, max-age=60')
  return c.json({ data })
})
