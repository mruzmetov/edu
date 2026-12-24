import type { Env } from '../env'
import { SITE_URL } from '../../../shared/contact'

/** Hamma uchun ochiq doimiy sahifalar (kirish talab qiladigan sahifalar xaritaga kirmaydi) */
export const PUBLIC_PATHS = ['/', '/kurslar', '/yonalishlar', '/attestatsiya', '/qanday-ishlaydi', '/oqituvchilar', '/yordam', '/shartlar', '/maxfiylik'] as const

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null)

/** sitemap.xml: doimiy sahifalar, e'lon qilingan kurslar va faol attestatsiya fanlari */
export async function sitemap(env: Env): Promise<Response> {
  const [courses, subjects] = await Promise.all([
    env.DB.prepare(`SELECT slug, COALESCE(published_at, created_at) AS at FROM courses WHERE is_published = 1 ORDER BY id LIMIT 5000`).all<Record<string, unknown>>(),
    env.DB.prepare(`SELECT slug FROM attestation_subjects WHERE is_active = 1 ORDER BY sort_order, id LIMIT 1000`).all<Record<string, unknown>>(),
  ])
  const urls: { loc: string; lastmod?: string | null }[] = [
    ...PUBLIC_PATHS.map((p) => ({ loc: p })),
    ...courses.results.map((c) => ({ loc: `/kurslar/${encodeURIComponent(String(c.slug))}`, lastmod: day(c.at) })),
    ...subjects.results.map((s) => ({ loc: `/attestatsiya/${encodeURIComponent(String(s.slug))}` })),
  ]
  const body =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${esc(SITE_URL + u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n') +
    `\n</urlset>\n`
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } })
}
