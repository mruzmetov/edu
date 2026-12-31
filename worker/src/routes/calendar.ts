import { Hono } from 'hono'
import type { AppEnv, SessionUser } from '../lib/session'
import { requireRole } from '../lib/session'
import { buildIcs } from '../lib/ics'
import { localized, pickLocale } from '../lib/locale'
import { LAB_DONE, LAB_DONE_AT } from '../lib/progress'
import type { Locale } from '../../../shared/types'
import { markEventMoved } from '../reminders'

export const calendar = new Hono<AppEnv>()
calendar.use('*', requireRole())

export const EVENT_KINDS = ['live', 'consultation', 'deadline', 'announcement', 'event'] as const
const AUDIENCES = ['all', 'students', 'teachers', 'course'] as const
const TZ = '+5 hours' // Asia/Tashkent, yozgi vaqt yo'q

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/

/** Toshkent kunlari oralig'ini UTC ISO chegaralariga aylantiradi ([from, to] ikkalasi ham kiradi) */
export function rangeBounds(from: string, to: string) {
  const start = new Date(`${from}T00:00:00+05:00`)
  const end = new Date(`${to}T00:00:00+05:00`)
  end.setUTCDate(end.getUTCDate() + 1)
  return { startIso: start.toISOString(), endIso: end.toISOString(), startSql: start.toISOString().slice(0, 19).replace('T', ' '), endSql: end.toISOString().slice(0, 19).replace('T', ' ') }
}

/** Foydalanuvchi ko'ra oladigan tadbirlar sharti */
function visibility(user: SessionUser): { sql: string; params: unknown[] } {
  if (user.role === 'admin') return { sql: '1 = 1', params: [] }
  if (user.role === 'teacher') {
    return {
      sql: `(e.audience IN ('all', 'teachers') OR e.created_by = ?V OR (e.audience = 'course' AND e.course_id IN (SELECT id FROM courses WHERE teacher_id = ?V)))`,
      params: [user.id],
    }
  }
  return {
    sql: `(e.audience IN ('all', 'students') OR (e.audience = 'course' AND e.course_id IN (SELECT course_id FROM enrollments WHERE user_id = ?V)))`,
    params: [user.id],
  }
}

async function loadEvents(db: D1Database, user: SessionUser, startIso: string, endIso: string, locale: Locale = 'uz') {
  const v = visibility(user)
  const sql = `SELECT e.*, c.title_uz AS course_title_uz, c.title_ru AS course_title_ru, c.slug AS course_slug FROM events e LEFT JOIN courses c ON c.id = e.course_id
     WHERE e.starts_at < ?1 AND COALESCE(e.ends_at, e.starts_at) >= ?2 AND ${v.sql.replace(/\?V/g, '?3')}
     ORDER BY e.starts_at LIMIT 500`
  const stmt = db.prepare(sql)
  const { results } = await (v.params.length ? stmt.bind(endIso, startIso, v.params[0]) : stmt.bind(endIso, startIso)).all<Record<string, unknown>>()
  return results.map((e) => ({
    id: e.id as number,
    title: e.title as string,
    description: e.description as string | null,
    kind: e.kind as string,
    startsAt: e.starts_at as string,
    endsAt: e.ends_at as string | null,
    allDay: !!e.all_day,
    locationUrl: e.location_url as string | null,
    audience: e.audience as string,
    course: e.course_id ? { id: e.course_id, title: localized(e, 'course_title', locale), slug: e.course_slug } : null,
    canEdit: user.role === 'admin' || e.created_by === user.id,
  }))
}

async function loadDeadlines(db: D1Database, user: SessionUser, startIso: string, endIso: string, locale: Locale = 'uz') {
  const scope =
    user.role === 'admin'
      ? '1 = 1'
      : user.role === 'teacher'
        ? 'c.teacher_id = ?3'
        : 'l.course_id IN (SELECT course_id FROM enrollments WHERE user_id = ?3)'
  const { results } = await db
    .prepare(
      `SELECT l.id, l.title_uz, l.title_ru, l.due_at, c.title_uz AS course_title_uz, c.title_ru AS course_title_ru, c.slug, ${LAB_DONE} AS done
       FROM labs l JOIN courses c ON c.id = l.course_id
       LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?3
       WHERE l.is_published = 1 AND l.due_at >= ?1 AND l.due_at < ?2 AND ${scope}
       ORDER BY l.due_at LIMIT 300`,
    )
    .bind(startIso, endIso, user.id)
    .all<Record<string, unknown>>()
  return results.map((r) => ({
    labId: r.id,
    title: localized(r, 'title', locale),
    dueAt: r.due_at,
    course: { title: localized(r, 'course_title', locale), slug: r.slug },
    done: !!r.done,
  }))
}

calendar.get('/', async (c) => {
  const user = c.get('user')!
  const from = c.req.query('from') ?? ''
  const to = c.req.query('to') ?? ''
  if (!DAY_RE.test(from) || !DAY_RE.test(to) || from > to) return c.json({ error: 'invalid_range' }, 400)
  const { startIso, endIso, startSql, endSql } = rangeBounds(from, to)
  if (Date.parse(endIso) - Date.parse(startIso) > 100 * 86_400_000) return c.json({ error: 'range_too_large' }, 400)
  const db = c.env.DB
  // Dars va kurs nomlari sayt tilida (ruscha nomi bo'lmasa o'zbekchasi)
  const locale = pickLocale(c.req.query('lang'))

  const [events, deadlines] = await Promise.all([loadEvents(db, user, startIso, endIso, locale), loadDeadlines(db, user, startIso, endIso, locale)])

  // Kunlik ma'lumotlar (issiqlik xaritasi va kun paneli uchun)
  let daily: Record<string, Record<string, number>> = {}
  let enrollments: unknown[] = []

  const merge = (rows: { d: string; n: number }[], key: string) => {
    for (const r of rows) (daily[r.d] ??= {})[key] = r.n
  }

  if (user.role === 'student') {
    const [xp, act] = await db.batch<{ d: string; n: number }>([
      db.prepare(`SELECT date(created_at, '${TZ}') AS d, SUM(points) AS n FROM points_ledger WHERE user_id = ?1 AND created_at >= ?2 AND created_at < ?3 GROUP BY d`).bind(user.id, startSql, endSql),
      db.prepare(`SELECT day AS d, 1 AS n FROM user_activity WHERE user_id = ?1 AND day BETWEEN ?2 AND ?3`).bind(user.id, from, to),
    ])
    merge(xp.results, 'xp')
    merge(act.results, 'active')
  } else if (user.role === 'teacher') {
    const { results } = await db
      .prepare(
        `SELECT date(e.created_at, '${TZ}') AS d, e.created_at, u.first_name, u.last_name, c.title_uz, c.title_ru, c.slug
         FROM enrollments e JOIN courses c ON c.id = e.course_id JOIN users u ON u.id = e.user_id
         WHERE c.teacher_id = ?1 AND e.created_at >= ?2 AND e.created_at < ?3 ORDER BY e.created_at LIMIT 1000`,
      )
      .bind(user.id, startSql, endSql)
      .all<Record<string, unknown>>()
    enrollments = results.map((r) => ({ day: r.d, at: r.created_at, name: [r.first_name, r.last_name].filter(Boolean).join(' '), course: localized(r, 'title', locale), slug: r.slug }))
    for (const r of results) {
      const d = (daily[r.d as string] ??= {})
      d.enrollments = (d.enrollments ?? 0) + 1
    }
  } else {
    const [reg, act, enr, passed] = await db.batch<{ d: string; n: number }>([
      db.prepare(`SELECT date(created_at, '${TZ}') AS d, COUNT(*) AS n FROM users WHERE created_at >= ?1 AND created_at < ?2 GROUP BY d`).bind(startSql, endSql),
      db.prepare(`SELECT day AS d, COUNT(*) AS n FROM user_activity WHERE day BETWEEN ?1 AND ?2 GROUP BY day`).bind(from, to),
      db.prepare(`SELECT date(created_at, '${TZ}') AS d, COUNT(*) AS n FROM enrollments WHERE created_at >= ?1 AND created_at < ?2 GROUP BY d`).bind(startSql, endSql),
      db.prepare(
        `SELECT date(at, '${TZ}') AS d, COUNT(*) AS n FROM (SELECT ${LAB_DONE_AT} AS at FROM lab_progress p JOIN labs l ON l.id = p.lab_id
           WHERE (p.test_passed_at >= ?1 OR p.practice_done_at >= ?1) AND ${LAB_DONE}) WHERE at >= ?1 AND at < ?2 GROUP BY d`,
      ).bind(startSql, endSql),
    ])
    merge(reg.results, 'registrations')
    merge(act.results, 'active')
    merge(enr.results, 'enrollments')
    merge(passed.results, 'labsPassed')
  }

  return c.json({ role: user.role, events, deadlines, daily, enrollments })
})

// ---------- Tadbirlarni boshqarish (admin; o'qituvchi faqat o'z kurslari uchun) ----------

interface EventInput {
  title?: unknown
  description?: unknown
  kind?: unknown
  startsAt?: unknown
  endsAt?: unknown
  allDay?: unknown
  locationUrl?: unknown
  audience?: unknown
  courseId?: unknown
}

async function validateEvent(db: D1Database, user: SessionUser, b: EventInput) {
  const title = typeof b.title === 'string' ? b.title.trim().slice(0, 200) : ''
  if (!title) return { error: 'title_required' as const }
  const kind = EVENT_KINDS.includes(b.kind as never) ? (b.kind as string) : 'event'
  const start = typeof b.startsAt === 'string' ? new Date(b.startsAt) : null
  if (!start || Number.isNaN(start.getTime())) return { error: 'invalid_start' as const }
  const end = typeof b.endsAt === 'string' && b.endsAt ? new Date(b.endsAt) : null
  if (end && (Number.isNaN(end.getTime()) || end < start)) return { error: 'invalid_end' as const }
  let audience = AUDIENCES.includes(b.audience as never) ? (b.audience as string) : 'all'
  const courseId = b.courseId ? Number(b.courseId) : null
  if (audience === 'course' && !courseId) return { error: 'course_required' as const }

  if (user.role === 'teacher') {
    // O'qituvchi faqat o'zi o'qitadigan kurs uchun tadbir yarata oladi
    if (!courseId) return { error: 'course_required' as const }
    const own = await db.prepare(`SELECT 1 FROM courses WHERE id = ?1 AND teacher_id = ?2`).bind(courseId, user.id).first()
    if (!own) return { error: 'forbidden' as const }
    audience = 'course'
  }
  let url: string | null = null
  if (typeof b.locationUrl === 'string' && b.locationUrl.trim()) {
    try {
      const u = new URL(b.locationUrl.trim())
      if (u.protocol !== 'https:') return { error: 'invalid_url' as const }
      url = u.toString()
    } catch {
      return { error: 'invalid_url' as const }
    }
  }
  const description = typeof b.description === 'string' && b.description.trim() ? b.description.trim().slice(0, 2000) : null
  return {
    values: [title, description, kind, start.toISOString(), end?.toISOString() ?? null, b.allDay ? 1 : 0, url, audience, courseId] as const,
  }
}

calendar.post('/events', requireRole('admin', 'teacher'), async (c) => {
  const user = c.get('user')!
  const v = await validateEvent(c.env.DB, user, await c.req.json<EventInput>().catch(() => ({})))
  if ('error' in v) return c.json({ error: v.error }, v.error === 'forbidden' ? 403 : 400)
  const r = await c.env.DB.prepare(
    `INSERT INTO events (title, description, kind, starts_at, ends_at, all_day, location_url, audience, course_id, created_by)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10) RETURNING id`,
  )
    .bind(...v.values, user.id)
    .first<{ id: number }>()
  return c.json({ data: r }, 201)
})

async function canModify(db: D1Database, user: SessionUser, id: number) {
  const ev = await db.prepare(`SELECT created_by FROM events WHERE id = ?1`).bind(id).first<{ created_by: number | null }>()
  if (!ev) return 'not_found'
  return user.role === 'admin' || ev.created_by === user.id ? 'ok' : 'forbidden'
}

calendar.put('/events/:id', requireRole('admin', 'teacher'), async (c) => {
  const user = c.get('user')!
  const id = Number(c.req.param('id'))
  const can = await canModify(c.env.DB, user, id)
  if (can !== 'ok') return c.json({ error: can }, can === 'not_found' ? 404 : 403)
  const v = await validateEvent(c.env.DB, user, await c.req.json<EventInput>().catch(() => ({})))
  if ('error' in v) return c.json({ error: v.error }, v.error === 'forbidden' ? 403 : 400)
  const before = await c.env.DB.prepare(`SELECT starts_at, all_day FROM events WHERE id = ?1`).bind(id).first<{ starts_at: string; all_day: number }>()
  await c.env.DB.prepare(
    `UPDATE events SET title = ?2, description = ?3, kind = ?4, starts_at = ?5, ends_at = ?6, all_day = ?7, location_url = ?8, audience = ?9, course_id = ?10 WHERE id = ?1`,
  )
    .bind(id, ...v.values)
    .run()
  // Vaqt o'zgardi: eslatma olganlar yangi vaqtni bilishi kerak (aks holda eski vaqtda kelishadi)
  const moved = !!before && (Date.parse(before.starts_at) !== Date.parse(v.values[3]) || !!before.all_day !== !!v.values[5])
  if (moved) await markEventMoved(c.env.DB, id)
  return c.json({ ok: true, moved })
})

calendar.delete('/events/:id', requireRole('admin', 'teacher'), async (c) => {
  const user = c.get('user')!
  const id = Number(c.req.param('id'))
  const can = await canModify(c.env.DB, user, id)
  if (can !== 'ok') return c.json({ error: can }, can === 'not_found' ? 404 : 403)
  await c.env.DB.prepare(`DELETE FROM events WHERE id = ?1`).bind(id).run()
  return c.json({ ok: true })
})

/** O'qituvchi tadbir yaratishi mumkin bo'lgan kurslar */
calendar.get('/courses', requireRole('admin', 'teacher'), async (c) => {
  const user = c.get('user')!
  const stmt =
    user.role === 'admin'
      ? c.env.DB.prepare(`SELECT id, title_uz AS title FROM courses ORDER BY title_uz`)
      : c.env.DB.prepare(`SELECT id, title_uz AS title FROM courses WHERE teacher_id = ?1 ORDER BY title_uz`).bind(user.id)
  const { results } = await stmt.all()
  return c.json({ data: results })
})

/** .ics eksport (Google Calendar, Apple, Outlook): oldingi 30 va keyingi 90 kun */
calendar.get('/export.ics', async (c) => {
  const user = c.get('user')!
  const now = Date.now()
  const startIso = new Date(now - 30 * 86_400_000).toISOString()
  const endIso = new Date(now + 90 * 86_400_000).toISOString()
  const [events, deadlines] = await Promise.all([loadEvents(c.env.DB, user, startIso, endIso, user.locale), loadDeadlines(c.env.DB, user, startIso, endIso, user.locale)])
  const origin = new URL(c.req.url).origin
  const ics = buildIcs('Zinnuraxon Education', [
    ...events.map((e) => ({ uid: `event-${e.id}@trymerge`, title: e.title, description: e.description, start: e.startsAt, end: e.endsAt, allDay: e.allDay, url: e.locationUrl })),
    ...deadlines.map((d) => ({
      uid: `lab-${d.labId}@trymerge`,
      title: `Muddat: ${d.title}`,
      description: String(d.course.title ?? ''),
      start: String(d.dueAt),
      url: `${origin}/lab/${d.labId}`,
    })),
  ])
  return c.body(ics, 200, {
    'Content-Type': 'text/calendar; charset=utf-8',
    'Content-Disposition': 'attachment; filename="zinnuraxon-kalendar.ics"',
    'Cache-Control': 'no-store',
  })
})
