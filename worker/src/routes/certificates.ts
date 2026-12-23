import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { localized, pickLocale } from '../lib/locale'
import { cleanFullName, newCertificateCode, normalizeCode } from '../lib/certificates'
import { hasCourseAccess, isEnrolled } from '../lib/access'

export const certificates = new Hono<AppEnv>()

type Row = Record<string, unknown>

/**
 * Kurs bo'yicha holat. Sertifikat sharti: kursdagi e'lon qilingan, testi bor har bir laboratoriyaning
 * testi topshirilgan bo'lishi kerak (testi yo'q laboratoriya hisobga kirmaydi), kamida bitta shunday laboratoriya bo'lsin.
 */
async function courseProgress(db: D1Database, userId: number, courseId: number) {
  const r = await db
    .prepare(
      `SELECT COUNT(*) AS total, COUNT(p.test_passed_at) AS done, ROUND(AVG(CASE WHEN p.test_passed_at IS NOT NULL THEN p.best_score END)) AS avg
       FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?1
       WHERE l.course_id = ?2 AND l.is_published = 1 AND EXISTS (SELECT 1 FROM lab_questions q WHERE q.lab_id = l.id)`,
    )
    .bind(userId, courseId)
    .first<{ total: number; done: number; avg: number | null }>()
  const total = r?.total ?? 0
  const done = r?.done ?? 0
  return { total, done, avg: r?.avg ?? null, eligible: total > 0 && done >= total }
}

const findOwn = (db: D1Database, userId: number, courseId: number) =>
  db.prepare(`SELECT code, issued_at FROM certificates WHERE user_id = ?1 AND course_id = ?2`).bind(userId, courseId).first<{ code: string; issued_at: string }>()

/** Mening sertifikatlarim */
certificates.get('/mine', requireRole(), async (c) => {
  const locale = pickLocale(c.req.query('lang'))
  const { results } = await c.env.DB.prepare(
    `SELECT code, course_title_uz, course_title_ru, issued_at, revoked_at FROM certificates WHERE user_id = ?1 ORDER BY issued_at DESC, id DESC LIMIT 100`,
  )
    .bind(c.get('user')!.id)
    .all<Row>()
  return c.json({
    data: results.map((r) => ({ code: r.code, courseTitle: localized(r, 'course_title', locale), issuedAt: r.issued_at, revoked: !!r.revoked_at })),
  })
})

/** Kurs sahifasi uchun: nechta test topshirilgan, sertifikat olish mumkinmi, berilganmi */
certificates.get('/course/:id', requireRole(), async (c) => {
  const user = c.get('user')!
  const courseId = Number(c.req.param('id'))
  if (!Number.isInteger(courseId)) return c.json({ error: 'not_found' }, 404)
  const [progress, own, course] = await Promise.all([
    courseProgress(c.env.DB, user.id, courseId),
    findOwn(c.env.DB, user.id, courseId),
    c.env.DB.prepare(`SELECT id, price, teacher_id FROM courses WHERE id = ?1`).bind(courseId).first<Row>(),
  ])
  // Pullik kursda sertifikat faqat kirish ochilgandan keyin beriladi (bepul tanishuv darsi yetarli emas)
  const access = !course || (await hasCourseAccess(c.env.DB, user, course))
  return c.json({
    total: progress.total,
    done: progress.done,
    eligible: progress.eligible && access,
    certificate: own ? { code: own.code, issuedAt: own.issued_at } : null,
    suggestedName: [user.firstName, user.lastName].filter(Boolean).join(' '),
  })
})

/** Sertifikat berish. Qayta chaqirilsa, avval berilgan sertifikat qaytadi (ism o'zgarmaydi) */
certificates.post('/', requireRole(), async (c) => {
  const user = c.get('user')!
  const db = c.env.DB
  const body = await c.req.json<{ courseId?: unknown; fullName?: unknown }>().catch(() => ({}) as { courseId?: unknown; fullName?: unknown })
  const courseId = Number(body.courseId)
  if (!Number.isInteger(courseId)) return c.json({ error: 'not_found' }, 404)

  const existing = await findOwn(db, user.id, courseId)
  if (existing) return c.json({ code: existing.code, issuedAt: existing.issued_at, created: false })

  const course = await db
    .prepare(
      `SELECT c.id, c.title_uz, c.title_ru, c.price, c.teacher_id, c.is_published, TRIM(COALESCE(t.first_name, '') || ' ' || COALESCE(t.last_name, '')) AS teacher
       FROM courses c LEFT JOIN users t ON t.id = c.teacher_id WHERE c.id = ?1`,
    )
    .bind(courseId)
    .first<{ id: number; title_uz: string; title_ru: string | null; price: number | null; teacher_id: number | null; is_published: number; teacher: string | null }>()
  // Saytdan olingan (arxiv) kurs: unga yozilgan o'quvchi boshlagan ishini tugatib, sertifikat ola oladi
  if (!course || (!course.is_published && !(await isEnrolled(db, user.id, courseId)))) return c.json({ error: 'not_found' }, 404)
  if (!(await hasCourseAccess(db, user, course))) return c.json({ error: 'payment_required' }, 402)

  const fullName = cleanFullName(body.fullName)
  if (!fullName) return c.json({ error: 'invalid_name' }, 400)

  const progress = await courseProgress(db, user.id, courseId)
  if (!progress.eligible) return c.json({ error: 'not_eligible', total: progress.total, done: progress.done }, 409)

  // Kod tasodifiy; juda kam ehtimolli to'qnashuvda qayta uriniladi. Bir vaqtda ikki so'rov kelsa, UNIQUE (user, kurs) ikkinchisini to'xtatadi
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = newCertificateCode()
    const res = await db
      .prepare(
        `INSERT OR IGNORE INTO certificates (code, user_id, course_id, full_name, course_title_uz, course_title_ru, teacher_name, labs_count, avg_score)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`,
      )
      .bind(code, user.id, courseId, fullName, course.title_uz, course.title_ru, course.teacher || null, progress.total, progress.avg)
      .run()
    const own = await findOwn(db, user.id, courseId)
    if (own) return c.json({ code: own.code, issuedAt: own.issued_at, created: res.meta.changes > 0 }, res.meta.changes > 0 ? 201 : 200)
  }
  return c.json({ error: 'internal_error' }, 500)
})

/** Ommaviy tekshirish: kod bo'yicha sertifikat ma'lumoti (kirish talab qilinmaydi) */
certificates.get('/:code', async (c) => {
  const code = normalizeCode(c.req.param('code'))
  if (!code) return c.json({ error: 'not_found' }, 404)
  const locale = pickLocale(c.req.query('lang'))
  const r = await c.env.DB.prepare(
    `SELECT ce.code, ce.full_name, ce.course_title_uz, ce.course_title_ru, ce.teacher_name, ce.labs_count, ce.avg_score, ce.issued_at, ce.revoked_at,
            (SELECT slug FROM courses c WHERE c.id = ce.course_id AND c.is_published = 1) AS course_slug
     FROM certificates ce WHERE ce.code = ?1`,
  )
    .bind(code)
    .first<Row>()
  if (!r) return c.json({ error: 'not_found' }, 404)
  c.header('Cache-Control', 'no-store')
  return c.json({
    code: r.code,
    valid: !r.revoked_at,
    fullName: r.full_name,
    courseTitle: localized(r, 'course_title', locale),
    courseSlug: r.course_slug ?? null,
    teacherName: r.teacher_name ?? null,
    labsCount: r.labs_count,
    avgScore: r.avg_score ?? null,
    issuedAt: r.issued_at,
  })
})
