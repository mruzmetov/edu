import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { localized, pickLocale } from '../lib/locale'
import { hasCourseAccess, isEnrolled, isStaffOf, priceOf } from '../lib/access'
import { LAB_PASSED } from '../lib/progress'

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
      labCount: r.lab_count,
      studentCount: r.student_count,
      price: priceOf(r),
    })),
  })
})

courses.get('/:slug', async (c) => {
  const locale = pickLocale(c.req.query('lang'))
  const user = c.get('user')
  const course = await c.env.DB.prepare(`SELECT * FROM courses WHERE slug = ?1`)
    .bind(c.req.param('slug'))
    .first<Record<string, unknown>>()
  if (!course) return c.json({ error: 'not_found' }, 404)
  const enrolled = await isEnrolled(c.env.DB, user?.id, course.id)
  const staff = isStaffOf(user, course)
  // E'lon qilinmagan kurs: admin va muallifga oldindan ko'rish; saytdan olingan kurs yozilgan o'quvchiga arxiv sifatida ochiq.
  // Boshqalarga kurs yo'q.
  const published = !!course.is_published
  if (!published && !staff && !enrolled) return c.json({ error: 'not_found' }, 404)

  const { results: labs } = await c.env.DB.prepare(
    `SELECT l.id, l.title_uz, l.title_ru, l.summary_uz, l.summary_ru, l.youtube_id, l.presentation_url, l.simulation_url, l.is_free_preview, l.is_published,
            (SELECT COUNT(*) FROM lab_questions q WHERE q.lab_id = l.id) AS question_count,
            l.practice_json IS NOT NULL AS has_practice,
            p.video_done_at, p.slides_done_at, p.test_passed_at, p.best_score, p.practice_done_at, p.practice_best, p.sim_done_at, ${LAB_PASSED} AS passed
     FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?2
     WHERE l.course_id = ?1 AND (l.is_published = 1 OR ?3 = 1) ORDER BY l.sort_order, l.id`,
  )
    .bind(course.id, user?.id ?? 0, !published && staff ? 1 : 0)
    .all<Record<string, unknown>>()

  const price = priceOf(course)
  const access = await hasCourseAccess(c.env.DB, user, course)
  // Darslar ketma-ket ochiladi: birinchi o'tilmagan darsdan keyingilari kutadi (labs.ts dagi sequenceLocked bilan bir qoida)
  let blocked = false
  const waiting = labs.map((l) => {
    const wait = blocked && !staff && !l.passed && !(price > 0 && l.is_free_preview)
    if (!l.passed) blocked = true
    return wait
  })

  return c.json({
    course: {
      id: course.id,
      slug: course.slug,
      title: localized(course, 'title', locale),
      description: localized(course, 'description', locale),
      category: course.category,
      coverUrl: course.cover_url,
      price,
    },
    enrolled,
    // Pullik kursda: to'lov qilinmaguncha faqat "bepul tanishuv" deb belgilangan dars ochiq
    access,
    // 'draft': hali e'lon qilinmagan (admin va muallif ko'radi); 'archived': saytdan olingan, yozilganlarga ochiq
    // Admin va muallifga hamma dars ochiq (ketma-ketlik qulfi faqat o'quvchiga)
    staff,
    state: published ? 'published' : staff ? 'draft' : 'archived',
    labs: labs.map((l, i) => ({
      id: l.id,
      locked: !access && !l.is_free_preview,
      waiting: waiting[i],
      done: !!user && !!l.passed,
      preview: price > 0 && !!l.is_free_preview,
      draft: !l.is_published,
      title: localized(l, 'title', locale),
      summary: localized(l, 'summary', locale),
      hasVideo: !!l.youtube_id,
      hasSlides: !!l.presentation_url,
      hasPractice: !!l.has_practice,
      hasSim: !!l.simulation_url,
      questionCount: l.question_count,
      progress: {
        video: !!l.video_done_at,
        slides: !!l.slides_done_at,
        test: !!l.test_passed_at,
        bestScore: l.best_score ?? null,
        practice: !!l.practice_done_at,
        practiceBest: l.practice_best ?? null,
        sim: !!l.sim_done_at,
      },
    })),
  })
})

courses.post('/:id/enroll', requireRole(), async (c) => {
  const id = Number(c.req.param('id'))
  const course = await c.env.DB.prepare(`SELECT id, price, teacher_id FROM courses WHERE id = ?1 AND is_published = 1`).bind(id).first<Record<string, unknown>>()
  if (!course) return c.json({ error: 'not_found' }, 404)
  // Pullik kursga o'zi yozila olmaydi: to'lovdan keyin kirishni admin ochadi
  if (priceOf(course) > 0 && !isStaffOf(c.get('user'), course)) return c.json({ error: 'payment_required' }, 402)
  await c.env.DB.prepare(`INSERT OR IGNORE INTO enrollments (user_id, course_id) VALUES (?1, ?2)`)
    .bind(c.get('user')!.id, id)
    .run()
  return c.json({ ok: true })
})
