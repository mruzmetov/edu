import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { grantAccess, revokeAccess, userAccess } from '../lib/payments'
import { caseVariants, cleanNote, likeEscape } from '../lib/review'
import { normalizeCode } from '../lib/certificates'

export const admin = new Hono<AppEnv>()
admin.use('*', requireRole('admin'))

export const USERS_PER_PAGE = 50

/**
 * Foydalanuvchi qidiruvi: to'liq ism ("Ali Valiyev" yoki "Valiyev Ali"), @username yoki Telegram ID.
 * Kirillcha so'rov katta-kichik harfdan qat'i nazar topiladi (caseVariants).
 */
function userSearch(q: string, params: unknown[]): string | null {
  const text = q.replace(/^@/, '').replace(/\s+/g, ' ').trim()
  if (!text) return null
  const parts: string[] = []
  for (const v of caseVariants(text)) {
    params.push(`%${likeEscape(v)}%`)
    const p = `?${params.length} ESCAPE '\\'`
    parts.push(`(first_name || ' ' || COALESCE(last_name, '')) LIKE ${p}`, `(COALESCE(last_name, '') || ' ' || first_name) LIKE ${p}`, `username LIKE ${p}`)
  }
  if (/^\d{3,15}$/.test(text)) {
    params.push(`${text}%`)
    parts.push(`CAST(telegram_id AS TEXT) LIKE ?${params.length}`)
  }
  return `(${parts.join(' OR ')})`
}

admin.get('/users', async (c) => {
  const role = c.req.query('role')
  const q = (c.req.query('q') ?? '').trim().slice(0, 80)
  const where: string[] = []
  const params: unknown[] = []
  if (role && ['student', 'teacher', 'admin'].includes(role)) {
    params.push(role)
    where.push(`role = ?${params.length}`)
  }
  const search = userSearch(q, params)
  if (search) where.push(search)
  const cond = where.length ? `WHERE ${where.join(' AND ')}` : ''
  // Haqiqiy umumiy son va bloklanganlar soni (faqat shu sahifadagi emas)
  const count = await c.env.DB.prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(is_blocked), 0) AS blocked FROM users ${cond}`)
    .bind(...params)
    .first<{ total: number; blocked: number }>()
  const total = count?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / USERS_PER_PAGE))
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(c.req.query('page') ?? 1)) || 1))
  params.push(USERS_PER_PAGE, (page - 1) * USERS_PER_PAGE)
  const { results } = await c.env.DB.prepare(
    `SELECT id, telegram_id, first_name, last_name, username, role, is_blocked, created_at, last_login_at, photo_v FROM users
     ${cond} ORDER BY created_at DESC, id DESC LIMIT ?${params.length - 1} OFFSET ?${params.length}`,
  )
    .bind(...params)
    .all()
  return c.json({ data: results, page, pages, total, blocked: count?.blocked ?? 0, perPage: USERS_PER_PAGE })
})

// ---------- Sertifikatlar: ro'yxat, qidiruv, bekor qilish va tiklash ----------
export const CERTS_PER_PAGE = 50

admin.get('/certificates', async (c) => {
  const q = (c.req.query('q') ?? '').replace(/\s+/g, ' ').trim().slice(0, 80)
  const status = c.req.query('status')
  const where: string[] = []
  const params: unknown[] = []
  if (status === 'valid') where.push(`ce.revoked_at IS NULL`)
  if (status === 'revoked') where.push(`ce.revoked_at IS NOT NULL`)
  if (q) {
    const parts: string[] = []
    for (const v of caseVariants(q)) {
      params.push(`%${likeEscape(v)}%`)
      const p = `?${params.length} ESCAPE '\\'`
      parts.push(`ce.full_name LIKE ${p}`, `ce.course_title_uz LIKE ${p}`, `ce.course_title_ru LIKE ${p}`, `ce.code LIKE ${p}`)
    }
    // Kod tirelarsiz yoki kichik harfda yozilgan bo'lsa ham topiladi
    const code = normalizeCode(q)
    if (code) {
      params.push(code)
      parts.push(`ce.code = ?${params.length}`)
    }
    where.push(`(${parts.join(' OR ')})`)
  }
  const cond = where.length ? `WHERE ${where.join(' AND ')}` : ''
  const count = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM certificates ce ${cond}`).bind(...params).first<{ total: number }>()
  const total = count?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / CERTS_PER_PAGE))
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(c.req.query('page') ?? 1)) || 1))
  params.push(CERTS_PER_PAGE, (page - 1) * CERTS_PER_PAGE)
  const { results } = await c.env.DB.prepare(
    `SELECT ce.id, ce.code, ce.user_id, ce.full_name, ce.course_title_uz, ce.course_title_ru, ce.labs_count, ce.avg_score, ce.issued_at, ce.revoked_at, ce.revoke_note,
            u.first_name, u.last_name, u.username
     FROM certificates ce LEFT JOIN users u ON u.id = ce.user_id
     ${cond} ORDER BY ce.issued_at DESC, ce.id DESC LIMIT ?${params.length - 1} OFFSET ?${params.length}`,
  )
    .bind(...params)
    .all()
  const totals = await c.env.DB.prepare(`SELECT COUNT(*) AS n, COUNT(revoked_at) AS revoked FROM certificates`).first<{ n: number; revoked: number }>()
  return c.json({ data: results, page, pages, total, all: totals?.n ?? 0, revoked: totals?.revoked ?? 0 })
})

/** Bekor qilingan sertifikat ommaviy tekshiruvda "haqiqiy emas" deb chiqadi; yozuv o'chirilmaydi va qayta tiklanishi mumkin */
admin.post('/certificates/:id/revoke', async (c) => {
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>)
  const res = await c.env.DB.prepare(`UPDATE certificates SET revoked_at = ?2, revoke_note = ?3 WHERE id = ?1 AND revoked_at IS NULL`)
    .bind(Number(c.req.param('id')), new Date().toISOString(), cleanNote(b.note) || null)
    .run()
  return res.meta.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})

admin.post('/certificates/:id/restore', async (c) => {
  const res = await c.env.DB.prepare(`UPDATE certificates SET revoked_at = NULL, revoke_note = NULL WHERE id = ?1 AND revoked_at IS NOT NULL`).bind(Number(c.req.param('id'))).run()
  return res.meta.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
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
