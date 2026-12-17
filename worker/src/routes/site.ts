import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { localized, pickLocale } from '../lib/locale'
import { sha256 } from '../lib/crypto'
import { escapeHtml } from '../lib/telegram'
import { formatPrice, validateLead } from '../lib/leads'
import type { Env } from '../env'

/** Ommaviy sayt: blog va arizalar (kurs arizasi yoki aloqa formasi). */
export const site = new Hono<AppEnv>()

const MAX_LEADS_PER_IP = 5 // 10 daqiqada

function mapPost(r: Record<string, unknown>, locale: 'uz' | 'ru', withBody = false) {
  return {
    id: r.id,
    slug: r.slug,
    title: localized(r, 'title', locale),
    excerpt: localized(r, 'excerpt', locale),
    ...(withBody ? { body: localized(r, 'body', locale) } : {}),
    coverUrl: r.cover_url,
    tag: r.tag,
    publishedAt: r.published_at,
  }
}

site.get('/stats', async (c) => {
  const r = await c.env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM courses WHERE is_published = 1) AS courses,
            (SELECT COUNT(*) FROM labs WHERE is_published = 1) AS labs,
            (SELECT COUNT(*) FROM attestation_subjects WHERE is_active = 1) AS subjects,
            (SELECT COUNT(*) FROM users WHERE is_blocked = 0) AS users`,
  ).first<Record<string, number>>()
  c.header('Cache-Control', 'public, max-age=300')
  return c.json({ courses: r?.courses ?? 0, labs: r?.labs ?? 0, subjects: r?.subjects ?? 0, users: r?.users ?? 0 })
})

site.get('/blog', async (c) => {
  const locale = pickLocale(c.req.query('lang'))
  const limit = Math.min(50, Math.max(1, Number(c.req.query('limit')) || 20))
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM blog_posts WHERE is_published = 1 AND published_at <= datetime('now') ORDER BY published_at DESC LIMIT ?1`,
  )
    .bind(limit)
    .all<Record<string, unknown>>()
  c.header('Cache-Control', 'public, max-age=60')
  return c.json({ data: results.map((r) => mapPost(r, locale)) })
})

site.get('/blog/:slug', async (c) => {
  const locale = pickLocale(c.req.query('lang'))
  const row = await c.env.DB.prepare(`SELECT * FROM blog_posts WHERE slug = ?1 AND is_published = 1`)
    .bind(c.req.param('slug'))
    .first<Record<string, unknown>>()
  if (!row) return c.json({ error: 'not_found' }, 404)
  return c.json({ post: mapPost(row, locale, true) })
})

site.post('/leads', async (c) => {
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>)
  const v = validateLead(b)
  if ('error' in v) return c.json({ error: v.error }, 400)
  const user = c.get('user')

  let course: { id: number; title_uz: string; price: number } | null = null
  if (b.courseId != null) {
    // Kursga ariza faqat ro'yxatdan o'tganlar uchun
    if (!user) return c.json({ error: 'unauthorized' }, 401)
    course = await c.env.DB.prepare(`SELECT id, title_uz, price FROM courses WHERE id = ?1 AND is_published = 1`)
      .bind(Number(b.courseId))
      .first()
    if (!course) return c.json({ error: 'not_found' }, 404)
  }

  const ipHash = await sha256(`lead:${c.req.header('cf-connecting-ip') ?? 'local'}`)
  const recent = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM leads WHERE ip_hash = ?1 AND created_at > datetime('now', '-10 minutes')`)
    .bind(ipHash)
    .first<{ n: number }>()
  if ((recent?.n ?? 0) >= MAX_LEADS_PER_IP) return c.json({ error: 'rate_limited' }, 429)

  await c.env.DB.prepare(`INSERT INTO leads (kind, course_id, user_id, name, phone, message, ip_hash) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`)
    .bind(course ? 'course' : 'contact', course?.id ?? null, user?.id ?? null, v.name, v.phone, v.message, ipHash)
    .run()

  const text = [
    course ? `📝 <b>Kursga yangi ariza</b>\n${escapeHtml(course.title_uz)} (${formatPrice(course.price)})` : '✉️ <b>Saytdan yangi xabar</b>',
    `👤 ${escapeHtml(v.name)}`,
    `📞 ${escapeHtml(v.phone)}`,
    v.message ? `💬 ${escapeHtml(v.message)}` : '',
  ]
    .filter(Boolean)
    .join('\n')
  c.executionCtx.waitUntil(notifyAdmins(c.env, text))
  return c.json({ ok: true }, 201)
})

async function notifyAdmins(env: Env, text: string) {
  if (!env.TELEGRAM_BOT_TOKEN) return
  const ids = new Set<string>((env.ADMIN_TELEGRAM_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean))
  const { results } = await env.DB.prepare(`SELECT telegram_id FROM users WHERE role = 'admin' AND is_blocked = 0 LIMIT 10`).all<{ telegram_id: number }>()
  results.forEach((r) => ids.add(String(r.telegram_id)))
  await Promise.all(
    [...ids].slice(0, 10).map((chat_id) =>
      fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id, text, parse_mode: 'HTML' }),
      }).catch(() => undefined),
    ),
  )
}
