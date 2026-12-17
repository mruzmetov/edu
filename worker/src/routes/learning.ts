import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { localized, pickLocale } from '../lib/locale'
import { tashkentDay } from '../lib/gamification'
import { award, levelFor } from '../lib/points'
import { CERT_CODE_RE, nextReview, publicName, tashkentDayStartUtc, todayKey, weekStartDay } from '../lib/learning'

/* ------------------------------------------------------------------ */
/* Takrorlash: xato qilingan savollar Leitner tizimi bo'yicha qaytadi  */
/* ------------------------------------------------------------------ */

export const review = new Hono<AppEnv>()
review.use('*', requireRole())

// Faqat testi topshirilgan laboratoriyalarning savollari beriladi: aks holda takrorlashda ko'rsatilgan
// to'g'ri javob bilan testni "ko'chirib" topshirish mumkin bo'lardi.
const DUE_SQL = `FROM review_items r
  JOIN lab_questions q ON q.id = r.question_id
  JOIN labs l ON l.id = r.lab_id AND l.is_published = 1
  JOIN lab_progress p ON p.lab_id = r.lab_id AND p.user_id = r.user_id AND p.test_passed_at IS NOT NULL
  WHERE r.user_id = ?1 AND r.due_day <= ?2`

review.get('/', async (c) => {
  const user = c.get('user')!
  const locale = pickLocale(c.req.query('lang'))
  const today = tashkentDay()
  const [{ results }, total, upcoming] = await Promise.all([
    c.env.DB.prepare(
      `SELECT q.id, q.prompt_uz, q.prompt_ru, q.options_json, r.box, l.id AS lab_id, l.title_uz, l.title_ru ${DUE_SQL}
       ORDER BY r.box, r.due_day LIMIT 20`,
    )
      .bind(user.id, today)
      .all<Record<string, unknown>>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS n ${DUE_SQL}`).bind(user.id, today).first<{ n: number }>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS n FROM review_items WHERE user_id = ?1 AND due_day > ?2`).bind(user.id, today).first<{ n: number }>(),
  ])
  return c.json({
    due: total?.n ?? 0,
    upcoming: upcoming?.n ?? 0,
    items: results.map((r) => ({
      questionId: r.id,
      prompt: localized(r, 'prompt', locale),
      options: JSON.parse(r.options_json as string),
      box: r.box,
      lab: { id: r.lab_id, title: localized(r, 'title', locale) },
    })),
  })
})

review.post('/:questionId', async (c) => {
  const user = c.get('user')!
  const body = await c.req.json<{ answer?: unknown }>().catch(() => ({}) as { answer?: unknown })
  const today = tashkentDay()
  const qid = Number(c.req.param('questionId'))
  const item = await c.env.DB.prepare(`SELECT r.box, q.correct_index, q.explanation ${DUE_SQL} AND r.question_id = ?3`)
    .bind(user.id, today, qid)
    .first<{ box: number; correct_index: number; explanation: string | null }>()
  if (!item) return c.json({ error: 'not_due' }, 404)

  const correct = body.answer === item.correct_index
  const out = nextReview(item.box, correct, today)
  if (out.mastered) {
    await c.env.DB.prepare(`DELETE FROM review_items WHERE user_id = ?1 AND question_id = ?2`).bind(user.id, qid).run()
  } else {
    await c.env.DB.prepare(
      `UPDATE review_items SET box = ?3, due_day = ?4, lapses = lapses + ?5, updated_at = datetime('now')
       WHERE user_id = ?1 AND question_id = ?2`,
    )
      .bind(user.id, qid, out.box, out.dueDay, correct ? 0 : 1)
      .run()
  }
  // Kuniga bitta takrorlash mukofoti (ledger dagi UNIQUE takrorlanishni oldini oladi)
  const gained = await award(c.env.DB, user.id, 'review_day', todayKey())
  const xp = gained
    ? levelFor(
        (await c.env.DB.prepare(`SELECT COALESCE(SUM(points), 0) AS xp FROM points_ledger WHERE user_id = ?1`).bind(user.id).first<{ xp: number }>())?.xp ?? 0,
      )
    : null
  return c.json({
    correct,
    correctIndex: item.correct_index,
    explanation: item.explanation,
    mastered: out.mastered,
    nextDay: out.mastered ? null : out.dueDay,
    gained,
    xp,
  })
})

/* ------------------------------------------------------------------ */
/* Reyting: haftalik liga (Duolingo uslubida) va umumiy reyting         */
/* ------------------------------------------------------------------ */

export const leaderboard = new Hono<AppEnv>()
leaderboard.use('*', requireRole())

leaderboard.get('/', async (c) => {
  const user = c.get('user')!
  const period = c.req.query('period') === 'all' ? 'all' : 'week'
  const since = period === 'week' ? tashkentDayStartUtc(weekStartDay()) : '0000-00-00 00:00:00'

  const scores = `SELECT pl.user_id, SUM(pl.points) AS xp FROM points_ledger pl
    JOIN users u ON u.id = pl.user_id AND u.is_blocked = 0
    WHERE pl.created_at >= ?1 GROUP BY pl.user_id`

  const [{ results: top }, me] = await Promise.all([
    c.env.DB.prepare(
      `SELECT s.user_id, s.xp, u.first_name, u.last_name FROM (${scores}) s JOIN users u ON u.id = s.user_id
       ORDER BY s.xp DESC, s.user_id LIMIT 20`,
    )
      .bind(since)
      .all<{ user_id: number; xp: number; first_name: string; last_name: string | null }>(),
    c.env.DB.prepare(
      `WITH s AS (${scores})
       SELECT COALESCE((SELECT xp FROM s WHERE user_id = ?2), 0) AS xp,
              (SELECT COUNT(*) FROM s WHERE xp > COALESCE((SELECT xp FROM s WHERE user_id = ?2), 0)) + 1 AS rank,
              (SELECT COUNT(*) FROM s) AS players`,
    )
      .bind(since, user.id)
      .first<{ xp: number; rank: number; players: number }>(),
  ])

  // Hafta tugashi (keyingi dushanba 00:00 Toshkent) — UI da qolgan vaqtni ko'rsatish uchun
  const weekEnds = new Date(Date.parse(`${weekStartDay()}T00:00:00Z`) + 7 * 86_400_000 - 5 * 3_600_000).toISOString()

  return c.json({
    period,
    weekEnds,
    top: top.map((r, i) => ({ rank: i + 1, name: publicName(r.first_name, r.last_name), xp: r.xp, me: r.user_id === user.id })),
    me: { xp: me?.xp ?? 0, rank: me?.rank ?? 1, players: me?.players ?? 0 },
  })
})

/* ------------------------------------------------------------------ */
/* Sertifikatlar: shaxsiy ro'yxat va ochiq tekshirish                   */
/* ------------------------------------------------------------------ */

export const certificates = new Hono<AppEnv>()

certificates.get('/verify/:code', async (c) => {
  const code = c.req.param('code').toUpperCase()
  if (!CERT_CODE_RE.test(code)) return c.json({ error: 'not_found' }, 404)
  const locale = pickLocale(c.req.query('lang'))
  const row = await c.env.DB.prepare(
    `SELECT ct.code, ct.issued_at, u.first_name, u.last_name, co.slug, co.title_uz, co.title_ru,
            (SELECT COUNT(*) FROM labs l WHERE l.course_id = co.id AND l.is_published = 1) AS labs,
            t.first_name AS t_first, t.last_name AS t_last
     FROM certificates ct JOIN users u ON u.id = ct.user_id JOIN courses co ON co.id = ct.course_id
     LEFT JOIN users t ON t.id = co.teacher_id
     WHERE ct.code = ?1`,
  )
    .bind(code)
    .first<Record<string, unknown>>()
  if (!row) return c.json({ error: 'not_found' }, 404)
  c.header('Cache-Control', 'public, max-age=300')
  return c.json({
    code: row.code,
    issuedAt: row.issued_at,
    // Sertifikat egasining to'liq ismi sertifikatning o'zida ko'rinadi (Coursera'dagi kabi)
    holder: [row.first_name, row.last_name].filter(Boolean).join(' '),
    course: { slug: row.slug, title: localized(row, 'title', locale), labs: row.labs },
    teacher: row.t_first ? [row.t_first, row.t_last].filter(Boolean).join(' ') : null,
  })
})

certificates.get('/', requireRole(), async (c) => {
  const user = c.get('user')!
  const locale = pickLocale(c.req.query('lang'))
  const { results } = await c.env.DB.prepare(
    `SELECT ct.code, ct.issued_at, co.slug, co.title_uz, co.title_ru FROM certificates ct JOIN courses co ON co.id = ct.course_id
     WHERE ct.user_id = ?1 ORDER BY ct.issued_at DESC`,
  )
    .bind(user.id)
    .all<Record<string, unknown>>()
  return c.json({
    data: results.map((r) => ({ code: r.code, issuedAt: r.issued_at, course: { slug: r.slug, title: localized(r, 'title', locale) } })),
  })
})
