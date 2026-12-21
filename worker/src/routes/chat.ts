import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { sha256 } from '../lib/crypto'
import { localized, pickLocale } from '../lib/locale'
import { priceOf } from '../lib/access'
import { askAssistant, formatSum, type Turn } from '../lib/assistant'
import { addMessage, cleanText, ensureThread, findThread, isTyping, loadMessages, notifyOperators, operatorStatus, type ChatMessage, type ThreadRow } from '../lib/chat'

/** Saytning o'ng past burchagidagi chat: AI yordamchi va operator bilan suhbat */
export const chat = new Hono<AppEnv>()

/** Kirmagan mehmon kuniga shuncha AI javob oladi (IP bo'yicha) */
export const GUEST_DAILY = 15
/** Kirgan foydalanuvchi 10 daqiqada shuncha xabar yoza oladi */
export const USER_BURST = 30

const fullName = (u: { firstName: string; lastName: string | null }) => `${u.firstName} ${u.lastName ?? ''}`.trim()

/** Operator rejimida javob kutilmoqdami: oxirgi so'z foydalanuvchiniki yoki "so'rov yuborildi" belgisi bo'lsa */
async function isWaiting(db: D1Database, thread: ThreadRow | null): Promise<boolean> {
  if (thread?.mode !== 'operator') return false
  const last = await db.prepare(`SELECT sender, body FROM chat_messages WHERE thread_id = ?1 ORDER BY id DESC LIMIT 1`).bind(thread.id).first<{ sender: string; body: string }>()
  if (!last) return false
  return last.sender === 'user' || (last.sender === 'system' && (last.body === 'operator_waiting' || last.body === 'operator_offline'))
}

async function view(db: D1Database, thread: ThreadRow | null, messages: ChatMessage[], online: boolean) {
  return {
    operator: { online },
    mode: thread?.mode ?? 'ai',
    typing: thread ? isTyping(thread) : false,
    waiting: await isWaiting(db, thread),
    messages,
  }
}

/** Holat: operator onlaynmi, suhbat rejimi va oxirgi xabarlar. ?after=ID berilsa faqat yangilari */
chat.get('/', async (c) => {
  c.header('Cache-Control', 'no-store')
  const user = c.get('user')
  const { online } = await operatorStatus(c.env.DB)
  if (!user) return c.json(await view(c.env.DB, null, [], online))
  const thread = await findThread(c.env.DB, user.id)
  if (!thread) return c.json(await view(c.env.DB, null, [], online))
  const after = Math.max(0, Number(c.req.query('after')) || 0)
  const messages = await loadMessages(c.env.DB, thread.id, after)
  // Oyna ochiq: operator xabarlari o'qilgan hisoblanadi
  if (thread.unread_user > 0) await c.env.DB.prepare(`UPDATE chat_threads SET unread_user = 0 WHERE id = ?1`).bind(thread.id).run()
  return c.json(await view(c.env.DB, thread, messages, online))
})

/** Chat yopiq turganda belgi uchun: o'qilmagan operator xabarlari soni (hech narsani o'qilgan qilmaydi) */
chat.get('/unread', async (c) => {
  c.header('Cache-Control', 'no-store')
  const user = c.get('user')
  if (!user) return c.json({ unread: 0 })
  const row = await c.env.DB.prepare(`SELECT unread_user FROM chat_threads WHERE user_id = ?1`).bind(user.id).first<{ unread_user: number }>()
  return c.json({ unread: row?.unread_user ?? 0 })
})

chat.post('/messages', async (c) => {
  const body = await c.req.json<{ text?: unknown; history?: unknown; lang?: unknown }>().catch(() => ({}) as Record<string, unknown>)
  const text = cleanText(body.text)
  if (!text) return c.json({ error: 'empty_message' }, 400)
  const locale = pickLocale(typeof body.lang === 'string' ? body.lang : undefined)
  const user = c.get('user')
  const db = c.env.DB

  // Mehmon: suhbat saqlanmaydi, tarixni brauzer yuboradi; faqat AI javob beradi
  if (!user) {
    const ip = c.req.header('cf-connecting-ip') ?? 'local'
    const day = new Date().toISOString().slice(0, 10)
    const used = await db
      .prepare(`INSERT INTO chat_guest_usage (ip_hash, day, count) VALUES (?1, ?2, 1) ON CONFLICT (ip_hash, day) DO UPDATE SET count = count + 1 RETURNING count`)
      .bind(await sha256(`chat:${ip}`), day)
      .first<{ count: number }>()
    if ((used?.count ?? 0) > GUEST_DAILY) return c.json({ error: 'chat_limit' }, 429)
    if (Math.random() < 0.02) c.executionCtx.waitUntil(db.prepare(`DELETE FROM chat_guest_usage WHERE day < ?1`).bind(day).run())
    const history: Turn[] = Array.isArray(body.history)
      ? body.history.slice(-10).flatMap((h) => {
          const t = h as { role?: unknown; content?: unknown }
          return (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string' ? [{ role: t.role, content: t.content } as Turn] : []
        })
      : []
    const reply = await askAssistant(c.env, locale, [...history, { role: 'user', content: text }])
    return c.json({ reply: reply ? { sender: 'ai', body: reply } : { sender: 'system', body: 'ai_unavailable' } })
  }

  const thread = await ensureThread(db, user.id)
  const since = new Date(Date.now() - 10 * 60_000).toISOString()
  const recent = await db.prepare(`SELECT COUNT(*) AS n FROM chat_messages WHERE thread_id = ?1 AND sender = 'user' AND created_at > ?2`).bind(thread.id, since).first<{ n: number }>()
  if ((recent?.n ?? 0) >= USER_BURST) return c.json({ error: 'chat_limit' }, 429)

  const mine = await addMessage(db, thread.id, 'user', text)
  const { online } = await operatorStatus(db)

  if (thread.mode === 'operator') {
    const course = thread.course_id ? await db.prepare(`SELECT title_uz FROM courses WHERE id = ?1`).bind(thread.course_id).first<{ title_uz: string }>() : null
    c.executionCtx.waitUntil(notifyOperators(c.env, { threadId: thread.id, name: fullName(user), username: user.username, text, course: course?.title_uz }))
    return c.json(await view(db, { ...thread, mode: 'operator' }, [mine], online))
  }

  // AI rejimi: oxirgi xabarlar kontekst sifatida beriladi (operator va tizim xabarlarisiz)
  const history = (await loadMessages(db, thread.id, 0, 24)).filter((m) => m.sender === 'user' || m.sender === 'ai').map((m): Turn => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.body }))
  const answer = await askAssistant(c.env, locale, history, user.firstName)
  const reply = answer ? await addMessage(db, thread.id, 'ai', answer) : await addMessage(db, thread.id, 'system', 'ai_unavailable')
  return c.json(await view(db, thread, [mine, reply], online))
})

/**
 * Operator bilan bog'lanish. courseId berilsa (pullik kurs tugmasi), foydalanuvchi nomidan
 * "shu kursni sotib olmoqchiman" xabari yoziladi va kurs suhbatga biriktiriladi.
 */
chat.post('/operator', requireRole(), async (c) => {
  const user = c.get('user')!
  const db = c.env.DB
  const body = await c.req.json<{ courseId?: unknown; lang?: unknown }>().catch(() => ({}) as Record<string, unknown>)
  const locale = pickLocale(typeof body.lang === 'string' ? body.lang : undefined)
  const thread = await ensureThread(db, user.id)
  const { online } = await operatorStatus(db)
  const added: ChatMessage[] = []

  const courseId = Number(body.courseId)
  let course: Record<string, unknown> | null = null
  if (Number.isInteger(courseId) && courseId > 0) {
    course = await db.prepare(`SELECT id, title_uz, title_ru, price FROM courses WHERE id = ?1 AND is_published = 1`).bind(courseId).first<Record<string, unknown>>()
    if (!course) return c.json({ error: 'not_found' }, 404)
  }

  // Allaqachon operator rejimida va yangi kurs so'ralmagan bo'lsa, takror xabar yozilmaydi
  if (thread.mode === 'operator' && !course) return c.json(await view(db, thread, [], online))

  let notice: string
  if (course) {
    const title = localized(course, 'title', locale) ?? ''
    const price = priceOf(course)
    notice =
      locale === 'ru'
        ? `Хочу купить курс «${title}».${price ? ` Цена: ${formatSum(price, 'ru')}.` : ''}`
        : `«${title}» kursini sotib olmoqchiman.${price ? ` Narxi: ${formatSum(price)}.` : ''}`
    added.push(await addMessage(db, thread.id, 'user', notice))
  } else {
    const last = await db.prepare(`SELECT body FROM chat_messages WHERE thread_id = ?1 AND sender = 'user' ORDER BY id DESC LIMIT 1`).bind(thread.id).first<{ body: string }>()
    notice = last?.body ? `Operator bilan bog'lanmoqchi. Oxirgi xabari: ${last.body}` : "Operator bilan bog'lanmoqchi."
  }
  added.push(await addMessage(db, thread.id, 'system', online ? 'operator_waiting' : 'operator_offline'))
  await db
    .prepare(`UPDATE chat_threads SET mode = 'operator', course_id = COALESCE(?2, course_id), unread_admin = unread_admin + 1 WHERE id = ?1`)
    .bind(thread.id, course ? course.id : null)
    .run()
  c.executionCtx.waitUntil(notifyOperators(c.env, { threadId: thread.id, name: fullName(user), username: user.username, text: notice, course: course ? String(course.title_uz) : null }))
  return c.json(await view(db, { ...thread, mode: 'operator' }, added, online))
})

/** AI yordamchiga qaytish */
chat.post('/ai', requireRole(), async (c) => {
  const thread = await findThread(c.env.DB, c.get('user')!.id)
  if (thread) await c.env.DB.prepare(`UPDATE chat_threads SET mode = 'ai' WHERE id = ?1`).bind(thread.id).run()
  const { online } = await operatorStatus(c.env.DB)
  return c.json(await view(c.env.DB, thread ? { ...thread, mode: 'ai' } : null, [], online))
})
