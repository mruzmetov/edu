import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { localized, pickLocale } from '../lib/locale'
import { doneSql, totalSql } from '../lib/progress'

/** Attestatsiya fanlari: ro'yxat hamma uchun ochiq, materiallar kirgandan keyin */
export const attestation = new Hono<AppEnv>()

attestation.get('/subjects', async (c) => {
  const locale = pickLocale(c.req.query('lang'))
  const user = c.get('user')
  const { results } = await c.env.DB.prepare(
    `SELECT s.*,
            (SELECT COUNT(*) FROM labs l WHERE l.subject_id = s.id AND l.is_published = 1) AS lab_count,
            ${totalSql('s.id', 'subject_id')} AS test_count, ${doneSql('s.id', '?1', 'subject_id')} AS done
     FROM attestation_subjects s WHERE s.is_active = 1 ORDER BY s.sort_order, s.id`,
  )
    .bind(user?.id ?? 0)
    .all<Record<string, unknown>>()
  return c.json({
    data: results.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: localized(s, 'name', locale),
      description: localized(s, 'description', locale),
      category: s.category,
      icon: s.icon,
      labCount: s.lab_count,
      // O'zlashtirish testi bor darslar bo'yicha hisoblanadi (lib/progress.ts)
      testCount: s.test_count,
      done: s.done,
    })),
  })
})

attestation.get('/subjects/:slug', async (c) => {
  const locale = pickLocale(c.req.query('lang'))
  const user = c.get('user')
  const s = await c.env.DB.prepare(`SELECT * FROM attestation_subjects WHERE slug = ?1 AND is_active = 1`)
    .bind(c.req.param('slug'))
    .first<Record<string, unknown>>()
  if (!s) return c.json({ error: 'not_found' }, 404)
  const { results: labs } = await c.env.DB.prepare(
    `SELECT l.id, l.title_uz, l.title_ru, l.summary_uz, l.summary_ru, l.youtube_id, l.presentation_url,
            (SELECT COUNT(*) FROM lab_questions q WHERE q.lab_id = l.id) AS question_count,
            l.practice_json IS NOT NULL AS has_practice,
            p.video_done_at, p.slides_done_at, p.test_passed_at, p.best_score, p.practice_done_at, p.practice_best
     FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?2
     WHERE l.subject_id = ?1 AND l.is_published = 1 ORDER BY l.sort_order, l.id`,
  )
    .bind(s.id, user?.id ?? 0)
    .all<Record<string, unknown>>()
  return c.json({
    subject: { id: s.id, slug: s.slug, name: localized(s, 'name', locale), description: localized(s, 'description', locale), category: s.category, icon: s.icon },
    labs: labs.map((l) => ({
      id: l.id,
      title: localized(l, 'title', locale),
      summary: localized(l, 'summary', locale),
      hasVideo: !!l.youtube_id,
      hasSlides: !!l.presentation_url,
      hasPractice: !!l.has_practice,
      questionCount: l.question_count,
      progress: { video: !!l.video_done_at, slides: !!l.slides_done_at, test: !!l.test_passed_at, bestScore: l.best_score ?? null, practice: !!l.practice_done_at, practiceBest: l.practice_best ?? null },
    })),
  })
})
