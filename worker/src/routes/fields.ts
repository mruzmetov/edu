import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { localized, pickLocale } from '../lib/locale'
import { COURSE_SUMMARY_SQL, courseSummary, sectionView } from '../lib/catalog'

/** Sohalar: soha -> bo'limlar -> kurslar (navbar "Sohalar" menyusi va sahifalari) */
export const fields = new Hono<AppEnv>()

type Row = Record<string, unknown>

fields.get('/', async (c) => {
  const locale = pickLocale(c.req.query('lang'))
  const [f, s] = await c.env.DB.batch<Row>([
    c.env.DB.prepare(`SELECT * FROM fields WHERE is_active = 1 ORDER BY sort_order, id`),
    c.env.DB.prepare(
      `SELECT s.*, (SELECT COUNT(*) FROM courses c WHERE c.section_id = s.id AND c.is_published = 1) AS course_count
       FROM field_sections s WHERE s.is_active = 1 ORDER BY s.sort_order, s.id`,
    ),
  ])
  c.header('Cache-Control', 'public, max-age=60')
  return c.json({
    data: f.results.map((r) => ({
      slug: r.slug,
      name: localized(r, 'name', locale),
      description: localized(r, 'description', locale),
      icon: r.icon ?? null,
      coverUrl: r.cover_url ?? null,
      sections: s.results.filter((x) => x.field_id === r.id).map((x) => ({ ...sectionView(x, locale), courseCount: x.course_count })),
    })),
  })
})

fields.get('/:slug', async (c) => {
  const locale = pickLocale(c.req.query('lang'))
  const field = await c.env.DB.prepare(`SELECT * FROM fields WHERE slug = ?1 AND is_active = 1`).bind(c.req.param('slug')).first<Row>()
  if (!field) return c.json({ error: 'not_found' }, 404)
  const [s, courses] = await c.env.DB.batch<Row>([
    c.env.DB.prepare(`SELECT * FROM field_sections WHERE field_id = ?1 AND is_active = 1 ORDER BY sort_order, id`).bind(field.id),
    c.env.DB.prepare(`${COURSE_SUMMARY_SQL} WHERE f.id = ?1 AND c.is_published = 1 AND s.is_active = 1 ORDER BY c.created_at DESC`).bind(field.id),
  ])
  c.header('Cache-Control', 'public, max-age=60')
  return c.json({
    field: {
      slug: field.slug,
      name: localized(field, 'name', locale),
      description: localized(field, 'description', locale),
      icon: field.icon ?? null,
      coverUrl: field.cover_url ?? null,
    },
    sections: s.results.map((x) => ({
      ...sectionView(x, locale),
      courses: courses.results.filter((r) => r.section_id === x.id).map((r) => courseSummary(r, locale)),
    })),
  })
})
