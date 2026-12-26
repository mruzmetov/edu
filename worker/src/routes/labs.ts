import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { localized, pickLocale } from '../lib/locale'
import { award, levelFor, scoreTest } from '../lib/points'
import { tashkentDay } from '../lib/gamification'
import { addDays } from '../lib/learning'
import { firstLabId, hasCourseAccess } from '../lib/access'

export const labs = new Hono<AppEnv>()
labs.use('*', requireRole())

/**
 * O'quvchiga dars faqat e'lon qilingan bo'lsa va (kursga tegishli bo'lsa) kursi ham e'lon qilingan bo'lsa ko'rinadi:
 * admin tasdiqlamagan kursning darsi to'g'ridan-to'g'ri havola bilan ham ochilmaydi.
 * preview berilsa: admin hammasini, o'qituvchi o'z kursining darslarini e'lon qilinmagan holida ham ko'ra oladi.
 */
async function loadLab(db: D1Database, id: number, preview?: { id: number; role: string }) {
  const lab = await db
    .prepare(
      `SELECT l.*, k.is_published AS course_published, k.teacher_id AS course_teacher_id, k.price AS course_price
       FROM labs l LEFT JOIN courses k ON k.id = l.course_id WHERE l.id = ?1`,
    )
    .bind(id)
    .first<Record<string, unknown>>()
  if (!lab) return null
  const open = !!lab.is_published && (lab.course_id == null || !!lab.course_published)
  const canPreview = !!preview && (preview.role === 'admin' || (preview.role === 'teacher' && lab.course_teacher_id === preview.id))
  return open || canPreview ? lab : null
}

/** Pullik kurs darsi: kirish ochilmagan bo'lsa faqat birinchi (tanishuv) darsi ochiq */
async function paidLocked(db: D1Database, lab: Record<string, unknown>, user: { id: number; role: 'student' | 'teacher' | 'admin' }): Promise<boolean> {
  if (lab.course_id == null) return false
  const course = { id: lab.course_id, price: lab.course_price, teacher_id: lab.course_teacher_id }
  if (await hasCourseAccess(db, user, course)) return false
  return (await firstLabId(db, lab.course_id)) !== lab.id
}

async function touchProgress(db: D1Database, userId: number, labId: number, column: 'video_done_at' | 'slides_done_at') {
  await db
    .prepare(
      `INSERT INTO lab_progress (user_id, lab_id, ${column}) VALUES (?1, ?2, datetime('now'))
       ON CONFLICT (user_id, lab_id) DO UPDATE SET ${column} = COALESCE(${column}, datetime('now')), updated_at = datetime('now')`,
    )
    .bind(userId, labId)
    .run()
}

async function totalXp(db: D1Database, userId: number) {
  const r = await db.prepare(`SELECT COALESCE(SUM(points), 0) AS xp FROM points_ledger WHERE user_id = ?1`).bind(userId).first<{ xp: number }>()
  return levelFor(r?.xp ?? 0)
}

labs.get('/:id', async (c) => {
  const user = c.get('user')!
  const locale = pickLocale(c.req.query('lang'))
  const lab = await loadLab(c.env.DB, Number(c.req.param('id')), user)
  if (!lab) return c.json({ error: 'not_found' }, 404)
  if (await paidLocked(c.env.DB, lab, user)) return c.json({ error: 'payment_required', courseId: lab.course_id }, 402)

  const [{ results: qs }, progress, course, subject] = await Promise.all([
    c.env.DB.prepare(`SELECT id, prompt_uz, prompt_ru, options_json FROM lab_questions WHERE lab_id = ?1 ORDER BY sort_order, id`)
      .bind(lab.id)
      .all<Record<string, unknown>>(),
    c.env.DB.prepare(`SELECT * FROM lab_progress WHERE user_id = ?1 AND lab_id = ?2`).bind(user.id, lab.id).first<Record<string, unknown>>(),
    lab.course_id
      ? c.env.DB.prepare(`SELECT slug, title_uz, title_ru FROM courses WHERE id = ?1`).bind(lab.course_id).first<Record<string, unknown>>()
      : Promise.resolve(null),
    lab.subject_id
      ? c.env.DB.prepare(`SELECT slug, name_uz, name_ru FROM attestation_subjects WHERE id = ?1`).bind(lab.subject_id).first<Record<string, unknown>>()
      : Promise.resolve(null),
  ])

  return c.json({
    lab: {
      id: lab.id,
      title: localized(lab, 'title', locale),
      summary: localized(lab, 'summary', locale),
      youtubeId: lab.youtube_id,
      transcript: lab.transcript_json ? JSON.parse(lab.transcript_json as string) : [],
      presentationUrl: lab.presentation_url,
      simulationUrl: lab.simulation_url,
      passPercent: lab.pass_percent,
      course: course ? { slug: course.slug, title: localized(course, 'title', locale) } : null,
      subject: subject ? { slug: subject.slug, name: localized(subject, 'name', locale) } : null,
    },
    // To'g'ri javoblar mijozga yuborilmaydi
    questions: qs.map((q) => ({ id: q.id, prompt: localized(q, 'prompt', locale), options: JSON.parse(q.options_json as string) })),
    progress: {
      video: !!progress?.video_done_at,
      slides: !!progress?.slides_done_at,
      test: !!progress?.test_passed_at,
      bestScore: (progress?.best_score as number | null) ?? null,
    },
  })
})

labs.post('/:id/complete', async (c) => {
  const user = c.get('user')!
  const body = await c.req.json<{ part?: string }>().catch(() => ({}) as { part?: string })
  const lab = await loadLab(c.env.DB, Number(c.req.param('id')))
  if (!lab) return c.json({ error: 'not_found' }, 404)
  if (await paidLocked(c.env.DB, lab, user)) return c.json({ error: 'payment_required' }, 402)
  const labId = lab.id as number

  let gained = 0
  if (body.part === 'video' && lab.youtube_id) {
    await touchProgress(c.env.DB, user.id, labId, 'video_done_at')
    gained = await award(c.env.DB, user.id, 'lab_video', labId)
  } else if (body.part === 'slides' && lab.presentation_url) {
    await touchProgress(c.env.DB, user.id, labId, 'slides_done_at')
    gained = await award(c.env.DB, user.id, 'lab_slides', labId)
  } else if (body.part === 'sim' && lab.simulation_url) {
    gained = await award(c.env.DB, user.id, 'lab_sim', labId)
  } else {
    return c.json({ error: 'invalid_part' }, 400)
  }
  return c.json({ gained, xp: await totalXp(c.env.DB, user.id) })
})

labs.post('/:id/test', async (c) => {
  const user = c.get('user')!
  const body = await c.req.json<{ answers?: unknown }>().catch(() => ({}) as { answers?: unknown })
  const lab = await loadLab(c.env.DB, Number(c.req.param('id')))
  if (!lab) return c.json({ error: 'not_found' }, 404)
  if (await paidLocked(c.env.DB, lab, user)) return c.json({ error: 'payment_required' }, 402)
  const labId = lab.id as number

  const { results } = await c.env.DB.prepare(
    `SELECT id, correct_index, explanation FROM lab_questions WHERE lab_id = ?1 ORDER BY sort_order, id`,
  )
    .bind(labId)
    .all<{ id: number; correct_index: number; explanation: string | null }>()
  if (results.length === 0) return c.json({ error: 'no_questions' }, 400)

  const score = scoreTest(results.map((r) => r.correct_index), body.answers)
  const passed = score.percent >= (lab.pass_percent as number)

  await c.env.DB.prepare(
    `INSERT INTO lab_progress (user_id, lab_id, best_score, test_attempts, test_passed_at)
     VALUES (?1, ?2, ?3, 1, CASE WHEN ?4 = 1 THEN datetime('now') END)
     ON CONFLICT (user_id, lab_id) DO UPDATE SET
       best_score = MAX(COALESCE(best_score, 0), ?3),
       test_attempts = test_attempts + 1,
       test_passed_at = COALESCE(test_passed_at, CASE WHEN ?4 = 1 THEN datetime('now') END),
       updated_at = datetime('now')`,
  )
    .bind(user.id, labId, score.percent, passed ? 1 : 0)
    .run()

  // Xato javoblar takrorlash navbatiga tushadi (ertaga, 1-quti). Ular faqat test topshirilgach ko'rsatiladi.
  const tomorrow = addDays(tashkentDay(), 1)
  const wrong = results.filter((r, i) => !(Array.isArray(body.answers) && body.answers[i] === r.correct_index))
  if (wrong.length) {
    await c.env.DB.batch(
      wrong.map((r) =>
        c.env.DB.prepare(
          `INSERT INTO review_items (user_id, question_id, lab_id, box, due_day, lapses) VALUES (?1, ?2, ?3, 1, ?4, 1)
           ON CONFLICT (user_id, question_id) DO UPDATE SET box = 1, due_day = MIN(due_day, ?4), lapses = lapses + 1, updated_at = datetime('now')`,
        ).bind(user.id, r.id, labId, tomorrow),
      ),
    )
  }

  const gained = passed ? await award(c.env.DB, user.id, 'lab_test', labId) : 0
  return c.json({
    ...score,
    passed,
    gained,
    reviewQueued: wrong.length,
    // To'g'ri javoblar faqat test muvaffaqiyatli topshirilgach ko'rsatiladi,
    // aks holda faqat qaysi savol xato ekanligi (javobni ko'chirib qayta topshirib bo'lmaydi)
    review: results.map((r, i) => {
      const ok = Array.isArray(body.answers) && body.answers[i] === r.correct_index
      return passed ? { ok, correct: r.correct_index, explanation: r.explanation } : { ok }
    }),
    xp: await totalXp(c.env.DB, user.id),
  })
})
