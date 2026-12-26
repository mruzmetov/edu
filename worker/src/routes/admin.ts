import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { grantAccess, revokeAccess, userAccess } from '../lib/payments'

export const admin = new Hono<AppEnv>()
admin.use('*', requireRole('admin'))

admin.get('/users', async (c) => {
  const role = c.req.query('role')
  const q = (c.req.query('q') ?? '').trim()
  const page = Math.max(1, Number(c.req.query('page') ?? 1) || 1)
  const limit = 50
  const where: string[] = []
  const params: unknown[] = []
  if (role && ['student', 'teacher', 'admin'].includes(role)) {
    params.push(role)
    where.push(`role = ?${params.length}`)
  }
  if (q) {
    params.push(`%${q}%`)
    where.push(`(first_name LIKE ?${params.length} OR last_name LIKE ?${params.length} OR username LIKE ?${params.length})`)
  }
  params.push(limit, (page - 1) * limit)
  const { results } = await c.env.DB.prepare(
    `SELECT id, first_name, last_name, username, role, is_blocked, created_at, last_login_at, photo_v FROM users
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY created_at DESC LIMIT ?${params.length - 1} OFFSET ?${params.length}`,
  )
    .bind(...params)
    .all()
  return c.json({ data: results, page })
})

/** Kursga kirishni qo'lda ochish yoki yopish (pullik kurs to'lovi chatdan tashqarida kelishilganda) */
admin.post('/users/:id/enroll', async (c) => {
  const userId = Number(c.req.param('id'))
  const body = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>)
  const r = await grantAccess(c.env.DB, { userId, courseId: Number(body.courseId), amount: body.amount, method: body.method, note: body.note, by: c.get('user')!.id })
  if (!r) return c.json({ error: 'not_found' }, 404)
  return c.json({ ok: true, granted: r.granted })
})

admin.delete('/users/:id/enroll/:courseId', async (c) => {
  const body = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>)
  const ok = await revokeAccess(c.env.DB, { userId: Number(c.req.param('id')), courseId: Number(c.req.param('courseId')), note: body.note, by: c.get('user')!.id })
  return ok ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})

admin.get('/users/:id/enrollments', async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT course_id FROM enrollments WHERE user_id = ?1`).bind(Number(c.req.param('id'))).all<{ course_id: number }>()
  // data: avvalgi ko'rinish (kurs id lari); courses va history: admin kartasidagi "Kurslari" bo'limi uchun
  return c.json({ data: results.map((r) => r.course_id), ...(await userAccess(c.env.DB, Number(c.req.param('id')))) })
})

admin.patch('/users/:id', async (c) => {
  const id = Number(c.req.param('id'))
  const body = await c.req.json<{ role?: string; isBlocked?: boolean }>().catch(() => ({}) as Record<string, never>)
  if (id === c.get('user')!.id) return c.json({ error: 'cannot_modify_self' }, 400)
  if (body.role && !['student', 'teacher', 'admin'].includes(body.role)) return c.json({ error: 'invalid_role' }, 400)

  const res = await c.env.DB.prepare(
    `UPDATE users SET role = COALESCE(?2, role), is_blocked = COALESCE(?3, is_blocked) WHERE id = ?1`,
  )
    .bind(id, body.role ?? null, typeof body.isBlocked === 'boolean' ? Number(body.isBlocked) : null)
    .run()
  if (!res.meta.changes) return c.json({ error: 'not_found' }, 404)
  if (body.isBlocked) await c.env.DB.prepare(`DELETE FROM sessions WHERE user_id = ?1`).bind(id).run()
  return c.json({ ok: true })
})
