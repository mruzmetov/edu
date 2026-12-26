import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { avatarUrl } from '../lib/avatar'
import { priceOf } from '../lib/access'
import { grantAccess } from '../lib/payments'
import { addMessage, cleanText, loadMessages, notifyUserOfReply, operatorStatus, setOperatorManual, touchOperatorSeen } from '../lib/chat'

/** Admin panelidagi "Chatlar": operator suhbatlarga shu yerdan (yoki Telegramdan) javob beradi */
export const adminChat = new Hono<AppEnv>()
adminChat.use('*', requireRole('admin'))

/** Suhbatlar ro'yxati: bir martada ko'rsatiladigan va eng ko'p ko'rsatiladigan son */
export const PAGE_THREADS = 100
export const MAX_THREADS = 500

const threadOf = (db: D1Database, id: number) => db.prepare(`SELECT * FROM chat_threads WHERE id = ?1`).bind(id).first<Record<string, unknown>>()

/** Suhbatlar ro'yxati. Sahifa ochiq turganda har necha soniyada chaqiriladi va operatorni "onlayn" qilib turadi */
adminChat.get('/threads', async (c) => {
  c.header('Cache-Control', 'no-store')
  const db = c.env.DB
  await touchOperatorSeen(db)
  // Qidiruv (ism, familiya yoki username bo'yicha) va ro'yxat uzunligi: sukut bo'yicha 100 ta, "yana" bilan 500 tagacha
  const q = (c.req.query('q') ?? '').trim().replace(/^@/, '').slice(0, 60)
  const limit = Math.min(MAX_THREADS, Math.max(1, Number(c.req.query('limit')) || PAGE_THREADS))
  const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`
  const { results } = await db
    .prepare(
      `SELECT t.id, t.mode, t.unread_admin, t.updated_at, t.course_id,
              u.id AS user_id, u.first_name, u.last_name, u.username, u.photo_v,
              k.title_uz AS course_title, k.price AS course_price,
              (SELECT 1 FROM enrollments e WHERE e.user_id = t.user_id AND e.course_id = t.course_id) AS enrolled,
              (SELECT m.body FROM chat_messages m WHERE m.thread_id = t.id ORDER BY m.id DESC LIMIT 1) AS last_body,
              (SELECT m.sender FROM chat_messages m WHERE m.thread_id = t.id ORDER BY m.id DESC LIMIT 1) AS last_sender
       FROM chat_threads t JOIN users u ON u.id = t.user_id LEFT JOIN courses k ON k.id = t.course_id
       WHERE ?1 = '' OR (u.first_name || ' ' || COALESCE(u.last_name, '')) LIKE ?2 ESCAPE '\\' OR COALESCE(u.username, '') LIKE ?2 ESCAPE '\\'
       ORDER BY (t.unread_admin > 0) DESC, t.updated_at DESC LIMIT ?3`,
    )
    .bind(q, like, limit + 1)
    .all<Record<string, unknown>>()
  const hasMore = results.length > limit
  if (hasMore) results.length = limit
  return c.json({
    operator: await operatorStatus(db),
    // Ko'rsatilganidan ko'p suhbat bor: sahifada "Yana ko'rsatish" chiqadi
    hasMore,
    threads: results.map((r) => ({
      id: r.id,
      mode: r.mode,
      unread: r.unread_admin,
      updatedAt: r.updated_at,
      user: { id: r.user_id, name: `${r.first_name} ${r.last_name ?? ''}`.trim(), username: r.username, avatarUrl: avatarUrl(r.user_id as number, r.photo_v as string | null) },
      course: r.course_id ? { id: r.course_id, title: r.course_title, price: priceOf({ price: r.course_price }), enrolled: !!r.enrolled } : null,
      last: r.last_body ? { sender: r.last_sender, body: String(r.last_body).slice(0, 140) } : null,
    })),
  })
})

/** Bitta suhbat xabarlari (?after=ID faqat yangilari). Ochilganda o'qilgan hisoblanadi */
adminChat.get('/threads/:id', async (c) => {
  c.header('Cache-Control', 'no-store')
  const id = Number(c.req.param('id'))
  const thread = await threadOf(c.env.DB, id)
  if (!thread) return c.json({ error: 'not_found' }, 404)
  const messages = await loadMessages(c.env.DB, id, Math.max(0, Number(c.req.query('after')) || 0), 200)
  if (Number(thread.unread_admin) > 0) await c.env.DB.prepare(`UPDATE chat_threads SET unread_admin = 0 WHERE id = ?1`).bind(id).run()
  return c.json({ mode: thread.mode, messages })
})

adminChat.post('/threads/:id/messages', async (c) => {
  const id = Number(c.req.param('id'))
  const body = await c.req.json<{ text?: unknown }>().catch(() => ({}) as { text?: unknown })
  const text = cleanText(body.text)
  if (!text) return c.json({ error: 'empty_message' }, 400)
  if (!(await threadOf(c.env.DB, id))) return c.json({ error: 'not_found' }, 404)
  const message = await addMessage(c.env.DB, id, 'operator', text)
  // Foydalanuvchi chatni yopgan bo'lsa, javob haqida Telegramda xabar oladi
  c.executionCtx.waitUntil(notifyUserOfReply(c.env, { threadId: id, text, origin: new URL(c.req.url).origin }))
  return c.json({ message }, 201)
})

/** Operator yozayotganini bildiradi: foydalanuvchida "operator yozmoqda…" ko'rinadi */
adminChat.post('/threads/:id/typing', async (c) => {
  await c.env.DB.prepare(`UPDATE chat_threads SET typing_at = ?2 WHERE id = ?1`).bind(Number(c.req.param('id')), new Date().toISOString()).run()
  return c.json({ ok: true })
})

/** Suhbatni yakunlash: foydalanuvchi yana AI yordamchi bilan gaplashadi */
adminChat.post('/threads/:id/close', async (c) => {
  const id = Number(c.req.param('id'))
  const thread = await threadOf(c.env.DB, id)
  if (!thread) return c.json({ error: 'not_found' }, 404)
  if (thread.mode === 'operator') await addMessage(c.env.DB, id, 'system', 'operator_closed')
  await c.env.DB.prepare(`UPDATE chat_threads SET mode = 'ai', unread_admin = 0, typing_at = NULL WHERE id = ?1`).bind(id).run()
  return c.json({ ok: true })
})

/**
 * To'lovdan keyin kursga kirishni ochadi.
 * Kurs so'rovda aniq ko'rsatiladi: suhbatda faqat oxirgi so'ralgan kurs saqlanadi, shuning uchun
 * o'quvchi arzon kursga to'lab, keyin qimmatini so'ragan bo'lsa, "suhbatdagi kurs" noto'g'ri kursni ochib yuborardi.
 */
adminChat.post('/threads/:id/grant', async (c) => {
  const id = Number(c.req.param('id'))
  const thread = await threadOf(c.env.DB, id)
  if (!thread) return c.json({ error: 'not_found' }, 404)
  const body = await c.req.json<Record<string, unknown>>().catch(() => ({}) as Record<string, unknown>)
  const courseId = Number(body.courseId)
  if (!Number.isInteger(courseId) || courseId <= 0) return c.json({ error: 'course_required' }, 400)
  const r = await grantAccess(c.env.DB, { userId: Number(thread.user_id), courseId, amount: body.amount, method: body.method, note: body.note, by: c.get('user')!.id })
  if (!r) return c.json({ error: 'not_found' }, 404)
  // Xabarda kurs nomi bor: o'quvchi aynan qaysi kurs ochilganini ko'radi
  if (r.granted) await addMessage(c.env.DB, id, 'system', `access_granted:${r.courseTitle}`)
  return c.json({ ok: true, granted: r.granted })
})

/** Onlayn/oflayn holatini qo'lda almashtirish (botdagi /online va /offline bilan bir xil) */
adminChat.post('/status', async (c) => {
  const body = await c.req.json<{ online?: unknown }>().catch(() => ({}) as { online?: unknown })
  await setOperatorManual(c.env.DB, !!body.online)
  return c.json({ operator: await operatorStatus(c.env.DB) })
})
