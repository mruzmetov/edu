import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { localized, pickLocale } from '../lib/locale'
import { outcomesList } from '../lib/leads'

export const courses = new Hono<AppEnv>()

courses.get('/', async (c) => {
  const locale = pickLocale(c.req.query('lang'))
  const { results } = await c.env.DB.prepare(
    `SELECT c.*, (SELECT COUNT(*) FROM labs l WHERE l.course_id = c.id AND l.is_published = 1) AS lab_count,
            (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count
     FROM courses c WHERE c.is_published = 1 ORDER BY c.created_at DESC LIMIT 200`,
  ).all<Record<string, unknown>>()
  c.header('Cache-Control', 'public, max-age=60')
  return c.json({
    data: results.map((r) => ({
      id: r.id,
      slug: r.slug,
      title: localized(r, 'title', locale),
      description: localized(r, 'description', locale),
      category: r.category,
      coverUrl: r.cover_url,
      price: r.price ?? 0,
      level: r.level,
      durationText: r.duration_text,
      labCount: r.lab_count,
      studentCount: r.student_count,
    })),
  })
})

courses.get('/:slug', async (c) => {
  const locale = pickLocale(c.req.query('lang'))
  const user = c.get('user')
  const course = await c.env.DB.prepare(
    `SELECT c.*, u.first_name AS teacher_first, u.last_name AS teacher_last,
            (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count
     FROM courses c LEFT JOIN users u ON u.id = c.teacher_id WHERE c.slug = ?1 AND c.is_published = 1`,
  )
    .bind(c.req.param('slug'))
    .first<Record<string, unknown>>()
  if (!course) return c.json({ error: 'not_found' }, 404)

  const { results: labs } = await c.env.DB.prepare(
    `SELECT l.id, l.title_uz, l.title_ru, l.summary_uz, l.summary_ru, l.youtube_id, l.presentation_url,
            (SELECT COUNT(*) FROM lab_questions q WHERE q.lab_id = l.id) AS question_count,
            p.video_done_at, p.slides_done_at, p.test_passed_at, p.best_score
     FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?2
     WHERE l.course_id = ?1 AND l.is_published = 1 ORDER BY l.sort_order, l.id`,
  )
    .bind(course.id, user?.id ?? 0)
    .all<Record<string, unknown>>()

  const enrolled = user
    ? !!(await c.env.DB.prepare(`SELECT 1 FROM enrollments WHERE user_id = ?1 AND course_id = ?2`)
        .bind(user.id, course.id)
        .first())
    : false

  return c.json({
    course: {
      id: course.id,
      slug: course.slug,
      title: localized(course, 'title', locale),
      description: localized(course, 'description', locale),
      category: course.category,
      coverUrl: course.cover_url,
      price: course.price ?? 0,
      level: course.level,
      durationText: course.duration_text,
      outcomes: outcomesList(localized(course, 'outcomes', locale)),
      teacher: course.teacher_first ? [course.teacher_first, course.teacher_last].filter(Boolean).join(' ') : null,
      studentCount: course.student_count,
    },
    enrolled,
    labs: labs.map((l) => ({
      id: l.id,
      title: localized(l, 'title', locale),
      summary: localized(l, 'summary', locale),
      hasVideo: !!l.youtube_id,
      hasSlides: !!l.presentation_url,
      questionCount: l.question_count,
      progress: {
        video: !!l.video_done_at,
        slides: !!l.slides_done_at,
        test: !!l.test_passed_at,
        bestScore: l.best_score ?? null,
      },
    })),
  })
})

courses.post('/:id/enroll', requireRole(), async (c) => {
  const id = Number(c.req.param('id'))
  const course = await c.env.DB.prepare(`SELECT price FROM courses WHERE id = ?1 AND is_published = 1`).bind(id).first<{ price: number }>()
  if (!course) return c.json({ error: 'not_found' }, 404)
  // Pullik kursga o'quvchi o'zi yozila olmaydi: ariza qoldiradi, admin bog'lanadi
  if ((course.price ?? 0) > 0 && c.get('user')!.role === 'student') return c.json({ error: 'payment_required' }, 402)
  await c.env.DB.prepare(`INSERT OR IGNORE INTO enrollments (user_id, course_id) VALUES (?1, ?2)`)
    .bind(c.get('user')!.id, id)
    .run()
  return c.json({ ok: true })
})
