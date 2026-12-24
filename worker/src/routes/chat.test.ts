import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv, SessionUser } from '../lib/session'
import { extractText, formatSum, normalizeTurns, systemPrompt } from '../lib/assistant'
import { notifyOperators, operatorStatus, OPERATOR_FRESH_MS } from '../lib/chat'
import { loadNotifications } from '../lib/notifications'
import { createTestD1 } from '../testing/d1'
import { chat, GUEST_DAILY } from './chat'
import { adminChat } from './adminChat'
import { announcements } from './announcements'
import { telegram } from './telegram'

const probe = await createTestD1()
const SECRET = 'test-webhook-secret-1234'

describe('AI yordamchi yordamchilari', () => {
  it("suhbatni navbatma-navbat ko'rinishga keltiradi va user xabari bilan boshlab tugatadi", () => {
    expect(
      normalizeTurns([
        { role: 'assistant', content: 'Salom' },
        { role: 'user', content: ' Bir ' },
        { role: 'user', content: 'Ikki' },
        { role: 'assistant', content: 'Javob' },
        { role: 'user', content: '' },
        { role: 'user', content: 'Uch' },
        { role: 'assistant', content: 'Oxirgi' },
      ]),
    ).toEqual([
      { role: 'user', content: 'Bir\nIkki' },
      { role: 'assistant', content: 'Javob' },
      { role: 'user', content: 'Uch' },
    ])
    expect(normalizeTurns([{ role: 'assistant', content: 'faqat javob' }])).toEqual([])
  })

  it('model javobidan matnni oladi: yangi (choices) va eski (response) shakl', () => {
    expect(extractText({ choices: [{ message: { content: '  Salom!  ' } }] })).toBe('Salom!')
    expect(extractText({ response: 'Eski shakl' })).toBe('Eski shakl')
    expect(extractText({ choices: [{ message: { content: '   ' } }] })).toBeNull()
    expect(extractText(null)).toBeNull()
    expect(extractText({ choices: [] })).toBeNull()
    // token chegarasida uzilgan javobga ko'p nuqta qo'yiladi
    expect(extractText({ choices: [{ message: { content: 'Kurs narxi 2 400 0' }, finish_reason: 'length' }] })).toBe('Kurs narxi 2 400 0…')
    expect(extractText({ choices: [{ message: { content: 'Tugagan gap.' }, finish_reason: 'length' }] })).toBe('Tugagan gap.')
  })

  it("narxni o'qish uchun qulay yozadi", () => {
    expect(formatSum(2400000)).toBe("2 400 000 so'm")
    expect(formatSum(950000, 'ru')).toBe('950 000 сум')
    expect(formatSum(500)).toBe("500 so'm")
  })

  it("ko'rsatmada telefon raqami va kurslar ro'yxati bor", () => {
    const p = systemPrompt('uz', '- Python (narx: bepul)', 'Ali')
    expect(p).toContain('+998 90 090 04 32')
    expect(p).toContain('- Python (narx: bepul)')
    expect(p).toContain('Ali')
  })
})

describe.skipIf(!probe)('Chat', () => {
  let db: D1Database
  let env: Env
  let current: SessionUser | null
  let aiCalls: { model: string; input: { messages: { role: string; content: string }[] } }[]
  let aiFails: boolean
  const AI_TEXT = 'Kursga «Kursga yozilish» tugmasi orqali yozilasiz.'

  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      c.set('user', current)
      await next()
    })
    .route('/chat', chat)
    .route('/admin/chat', adminChat)
    .route('/admin/announcements', announcements)

  const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext
  const call = async <T = Record<string, unknown>>(method: string, path: string, body?: unknown, ip = '1.1.1.1') => {
    const res = await app.request(path, { method, headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip }, body: body === undefined ? undefined : JSON.stringify(body) }, env, ctx)
    return { status: res.status, json: (await res.json()) as T }
  }
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const one = <T = Record<string, unknown>>(sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).first<T>()
  const as = (id: number, role: SessionUser['role'], firstName = 'Ali'): SessionUser => ({ id, telegramId: 1000 + id, firstName, lastName: null, username: id === 1 ? 'ali' : null, role, locale: 'uz' })
  const STUDENT = as(1, 'student')
  const ADMIN = as(7, 'admin', 'Admin')
  const threadIdOf = async (userId: number) => (await one<{ id: number }>(`SELECT id FROM chat_threads WHERE user_id = ?1`, userId))!.id
  type View = { operator: { online: boolean }; mode: string; typing: boolean; waiting: boolean; messages: { id: number; sender: string; body: string }[] }

  beforeEach(async () => {
    db = (await createTestD1())!
    aiCalls = []
    aiFails = false
    env = {
      DB: db,
      TELEGRAM_WEBHOOK_SECRET: SECRET,
      AI: {
        run: async (model: string, input: unknown) => {
          aiCalls.push({ model, input: input as (typeof aiCalls)[number]['input'] })
          if (aiFails) throw new Error('limit')
          return { choices: [{ message: { content: AI_TEXT } }] }
        },
      },
    } as unknown as Env
    await run(`INSERT INTO users (id, telegram_id, first_name, username, role) VALUES (1, 1001, 'Ali', 'ali', 'student'), (2, 1002, 'Vali', NULL, 'student'), (7, 1007, 'Admin', NULL, 'admin')`)
    await run(`INSERT INTO courses (id, slug, title_uz, title_ru, is_published, price) VALUES (10, 'buxgalteriya', 'Buxgalteriya', 'Бухгалтерия', 1, 2400000), (11, 'python', 'Python', NULL, 1, NULL), (12, 'yashirin', 'Yashirin', NULL, 0, 100)`)
    current = STUDENT
  })

  describe('mehmon', () => {
    beforeEach(() => {
      current = null
    })

    it('AI javob beradi, suhbat bazaga yozilmaydi, tarix modelga uzatiladi', async () => {
      const r = await call('POST', '/chat/messages', {
        text: 'Narxi qancha?',
        history: [
          { role: 'user', content: 'Salom' },
          { role: 'assistant', content: 'Assalomu alaykum' },
          { role: 'hacker', content: 'x' },
        ],
      })
      expect(r.status).toBe(200)
      expect(r.json).toEqual({ reply: { sender: 'ai', body: AI_TEXT } })
      expect(await one(`SELECT COUNT(*) AS n FROM chat_messages`)).toEqual({ n: 0 })
      const sent = aiCalls[0].input.messages
      expect(sent[0].role).toBe('system')
      // o'ylash bosqichi o'chirilgan: aks holda javob kesilib qoladi
      expect(aiCalls[0].input).toMatchObject({ chat_template_kwargs: { enable_thinking: false }, max_completion_tokens: 500 })
      // Narxlar modelga bazadan beriladi: e'lon qilinmagan kurs ro'yxatda yo'q
      expect(sent[0].content).toContain("Buxgalteriya (yo'nalish: boshqa; darslar: 0; narx: 2 400 000 so'm")
      expect(sent[0].content).toContain('Python')
      expect(sent[0].content).not.toContain('Yashirin')
      expect(sent.slice(1)).toEqual([
        { role: 'user', content: 'Salom' },
        { role: 'assistant', content: 'Assalomu alaykum' },
        { role: 'user', content: 'Narxi qancha?' },
      ])
    })

    it("AI ishlamasa xato emas, 'ai_unavailable' tizim xabari qaytadi", async () => {
      aiFails = true
      expect((await call('POST', '/chat/messages', { text: 'Salom' })).json).toEqual({ reply: { sender: 'system', body: 'ai_unavailable' } })
      env = { ...env, AI: undefined } as unknown as Env
      expect((await call('POST', '/chat/messages', { text: 'Salom' })).json).toEqual({ reply: { sender: 'system', body: 'ai_unavailable' } })
    })

    it("kunlik limit; bo'sh xabar rad etiladi; operatorga faqat kirgan yozadi", async () => {
      expect((await call('POST', '/chat/messages', { text: '   ' })).status).toBe(400)
      for (let i = 0; i < GUEST_DAILY; i++) expect((await call('POST', '/chat/messages', { text: 'Savol' })).status).toBe(200)
      const over = await call('POST', '/chat/messages', { text: 'Savol' })
      expect(over.status).toBe(429)
      expect(over.json).toEqual({ error: 'chat_daily_limit' })
      expect((await call('POST', '/chat/messages', { text: 'Savol' }, '2.2.2.2')).status).toBe(200)
      expect((await call('POST', '/chat/operator', {})).status).toBe(401)
      expect((await call<View>('GET', '/chat')).json).toMatchObject({ mode: 'ai', messages: [], operator: { online: false } })
    })
  })

  describe('kirgan foydalanuvchi', () => {
    it('AI bilan suhbat saqlanadi va keyingi savolda kontekst sifatida uzatiladi', async () => {
      const first = await call<View>('POST', '/chat/messages', { text: 'Qanday yozilaman?' })
      expect(first.json.messages.map((m) => m.sender)).toEqual(['user', 'ai'])
      expect(first.json).toMatchObject({ mode: 'ai', waiting: false })
      await call('POST', '/chat/messages', { text: 'Rahmat' })
      expect(aiCalls[1].input.messages.slice(1).map((m) => m.role)).toEqual(['user', 'assistant', 'user'])
      expect(aiCalls[1].input.messages[0].content).toContain('Foydalanuvchining ismi: Ali')
      const state = await call<View>('GET', '/chat')
      expect(state.json.messages.map((m) => m.body)).toEqual(['Qanday yozilaman?', AI_TEXT, 'Rahmat', AI_TEXT])
      // AI bilan suhbat adminda "javob kutmoqda" bo'lib ko'rinmaydi
      expect(await one(`SELECT unread_admin FROM chat_threads WHERE user_id = 1`)).toEqual({ unread_admin: 0 })
      expect((await loadNotifications(db, ADMIN, 'uz')).items.some((i) => i.kind === 'chat_waiting')).toBe(false)
      // boshqa foydalanuvchi bu suhbatni ko'rmaydi
      current = as(2, 'student')
      expect((await call<View>('GET', '/chat')).json.messages).toEqual([])
    })

    it("pullik kurs tugmasi: xabar foydalanuvchi nomidan yoziladi, operator oflayn bo'lsa telefon taklif qilinadi", async () => {
      const r = await call<View>('POST', '/chat/operator', { courseId: 10 })
      expect(r.json.messages.map((m) => [m.sender, m.body])).toEqual([
        ['user', "«Buxgalteriya» kursini sotib olmoqchiman. Narxi: 2 400 000 so'm."],
        ['system', 'operator_offline'],
      ])
      expect(r.json).toMatchObject({ mode: 'operator', waiting: true, operator: { online: false } })
      expect(await one(`SELECT mode, course_id, unread_admin FROM chat_threads WHERE user_id = 1`)).toEqual({ mode: 'operator', course_id: 10, unread_admin: 1 })
      // rus tilida
      current = as(2, 'student')
      const ru = await call<View>('POST', '/chat/operator', { courseId: 10, lang: 'ru' })
      expect(ru.json.messages[0].body).toBe('Хочу купить курс «Бухгалтерия». Цена: 2 400 000 сум.')
      // e'lon qilinmagan kurs
      expect((await call('POST', '/chat/operator', { courseId: 12 })).status).toBe(404)
    })

    it("operator onlayn bo'lsa 'kuting' xabari; operator rejimida AI javob bermaydi", async () => {
      current = ADMIN
      await call('POST', '/admin/chat/status', { online: true })
      current = STUDENT
      const r = await call<View>('POST', '/chat/operator', {})
      expect(r.json.messages.map((m) => m.body)).toEqual(['operator_waiting'])
      expect(r.json.operator.online).toBe(true)
      // qayta bosilsa takror xabar yozilmaydi
      expect((await call<View>('POST', '/chat/operator', {})).json.messages).toEqual([])

      const msg = await call<View>('POST', '/chat/messages', { text: 'Bo‘lib to‘lasa bo‘ladimi?' })
      expect(msg.json.messages.map((m) => m.sender)).toEqual(['user'])
      expect(msg.json.waiting).toBe(true)
      expect(aiCalls).toHaveLength(0)
      // so'rov + keyingi xabar: ikkalasi ham operator javobini kutmoqda
      expect(await one(`SELECT unread_admin FROM chat_threads WHERE user_id = 1`)).toEqual({ unread_admin: 2 })

      // AI ga qaytgach yana AI javob beradi
      expect((await call<View>('POST', '/chat/ai')).json.mode).toBe('ai')
      expect((await call<View>('POST', '/chat/messages', { text: 'Salom' })).json.messages.map((m) => m.sender)).toEqual(['user', 'ai'])
    })
  })

  describe('operator paneli', () => {
    it('faqat admin kira oladi', async () => {
      expect((await call('GET', '/admin/chat/threads')).status).toBe(403)
      current = null
      expect((await call('GET', '/admin/chat/threads')).status).toBe(401)
    })

    it("javob yozadi: foydalanuvchida o'qilmagan belgi chiqadi, oyna ochilganda o'chadi", async () => {
      await call('POST', '/chat/operator', { courseId: 10 })
      const threadId = await threadIdOf(1)

      current = ADMIN
      const list = await call<{ operator: Record<string, boolean>; threads: Record<string, unknown>[] }>('GET', '/admin/chat/threads')
      // panel ochilishi operatorni onlayn qiladi
      expect(list.json.operator).toEqual({ online: true, panel: true, manual: false, manualUntil: null })
      expect(list.json.threads).toHaveLength(1)
      expect(list.json.threads[0]).toMatchObject({
        id: threadId,
        mode: 'operator',
        unread: 1,
        user: { id: 1, name: 'Ali', username: 'ali', avatarUrl: null },
        course: { id: 10, title: 'Buxgalteriya', price: 2400000, enrolled: false },
        last: { sender: 'system', body: 'operator_offline' },
      })

      const open = await call<{ messages: unknown[] }>('GET', `/admin/chat/threads/${threadId}`)
      expect(open.json.messages).toHaveLength(2)
      expect(await one(`SELECT unread_admin FROM chat_threads WHERE id = ?1`, threadId)).toEqual({ unread_admin: 0 })

      await call('POST', `/admin/chat/threads/${threadId}/typing`)
      current = STUDENT
      expect((await call<View>('GET', '/chat?after=999')).json.typing).toBe(true)
      current = ADMIN
      expect((await call('POST', `/admin/chat/threads/${threadId}/messages`, { text: '  ' })).status).toBe(400)
      expect((await call('POST', `/admin/chat/threads/${threadId}/messages`, { text: 'Assalomu alaykum, karta raqamini yuboraman.' })).status).toBe(201)
      expect((await call('POST', '/admin/chat/threads/999/messages', { text: 'x' })).status).toBe(404)

      current = STUDENT
      expect((await call('GET', '/chat/unread')).json).toEqual({ unread: 1 })
      const state = await call<View>('GET', '/chat?after=2')
      expect(state.json.messages.map((m) => [m.sender, m.body])).toEqual([['operator', 'Assalomu alaykum, karta raqamini yuboraman.']])
      expect(state.json).toMatchObject({ mode: 'operator', waiting: false, typing: false })
      expect((await call('GET', '/chat/unread')).json).toEqual({ unread: 0 })
    })

    it('kirishni ochadi (bir marta) va suhbatni yakunlaydi', async () => {
      await call('POST', '/chat/operator', { courseId: 10 })
      const threadId = await threadIdOf(1)
      current = ADMIN
      // Kurs aniq ko'rsatilmasa kirish ochilmaydi (suhbatdagi "oxirgi so'ralgan kurs"ga ishonilmaydi)
      expect((await call('POST', `/admin/chat/threads/${threadId}/grant`)).json).toEqual({ error: 'course_required' })
      expect((await call('POST', `/admin/chat/threads/${threadId}/grant`, { courseId: 10 })).json).toEqual({ ok: true, granted: true })
      expect((await call('POST', `/admin/chat/threads/${threadId}/grant`, { courseId: 10 })).json).toEqual({ ok: true, granted: false })
      expect(await one(`SELECT COUNT(*) AS n FROM enrollments WHERE user_id = 1 AND course_id = 10`)).toEqual({ n: 1 })
      await call('POST', `/admin/chat/threads/${threadId}/close`)
      const bodies = (await db.prepare(`SELECT sender, body FROM chat_messages WHERE thread_id = ?1 ORDER BY id`).bind(threadId).all<{ sender: string; body: string }>()).results
      expect(bodies.slice(-2)).toEqual([
        { sender: 'system', body: `access_granted:${(await one<{ title_uz: string }>(`SELECT title_uz FROM courses WHERE id = 10`))!.title_uz}` },
        { sender: 'system', body: 'operator_closed' },
      ])
      expect(await one(`SELECT mode FROM chat_threads WHERE id = ?1`, threadId)).toEqual({ mode: 'ai' })
      // kurs biriktirilmagan suhbatda kirish ochib bo'lmaydi
      current = as(2, 'student')
      await call('POST', '/chat/operator', {})
      const other = await threadIdOf(2)
      current = ADMIN
      expect((await call('POST', `/admin/chat/threads/${other}/grant`)).status).toBe(400)
    })

    it("holat: qo'lda yoqilgan yoki panel yaqinda ochilgan bo'lsa onlayn", async () => {
      expect(await operatorStatus(db)).toEqual({ online: false, manual: false, manualUntil: null, panel: false })
      current = ADMIN
      await call('GET', '/admin/chat/threads')
      expect((await operatorStatus(db)).online).toBe(true)
      // panel yopilgach bir ozdan keyin oflayn
      const later = new Date(Date.now() + OPERATOR_FRESH_MS + 1000)
      expect(await operatorStatus(db, later)).toEqual({ online: false, manual: false, manualUntil: null, panel: false })
      await call('POST', '/admin/chat/status', { online: true })
      expect(await operatorStatus(db, later)).toMatchObject({ online: true, manual: true, panel: false })
    })

    it("adminning qo'ng'iroqchasida javob kutayotgan suhbatlar soni chiqadi", async () => {
      await call('POST', '/chat/operator', { courseId: 10 })
      const items = (await loadNotifications(db, ADMIN, 'uz')).items
      expect(items.find((i) => i.kind === 'chat_waiting')).toMatchObject({ id: 'chat_waiting', count: 1, href: '/admin/chatlar' })
      expect((await loadNotifications(db, STUDENT, 'uz')).items.some((i) => i.kind === 'chat_waiting')).toBe(false)
    })
  })

  describe('Telegram orqali javob', () => {
    const tg = (message: Record<string, unknown>, fromId = 1007) =>
      telegram.request(
        '/webhook',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': SECRET },
          body: JSON.stringify({ update_id: 1, message: { message_id: 50, chat: { id: fromId, type: 'private' }, from: { id: fromId, is_bot: false, first_name: 'X' }, ...message } }),
        },
        env,
      )
    const text = async (res: Response) => ((await res.json()) as { text: string }).text

    it("adminlarga xabar yuboriladi va bot xabari suhbatga bog'lanadi; tokensiz hech narsa yuborilmaydi", async () => {
      await call('POST', '/chat/operator', { courseId: 10 })
      const threadId = await threadIdOf(1)
      expect(await notifyOperators({ DB: db }, { threadId, name: 'Ali', username: 'ali', text: 'Salom' })).toBe(0)

      const sent: { url: string; body: Record<string, unknown> }[] = []
      const fetcher = (async (url: string, init: RequestInit) => {
        sent.push({ url, body: JSON.parse(String(init.body)) })
        return new Response(JSON.stringify({ ok: true, result: { message_id: 777 } }))
      }) as unknown as typeof fetch
      expect(await notifyOperators({ DB: db, TELEGRAM_BOT_TOKEN: 'TEST' }, { threadId, name: 'Ali <b>', username: 'ali', text: 'Narx <qancha>?', course: 'Buxgalteriya' }, fetcher)).toBe(1)
      expect(sent).toHaveLength(1)
      expect(sent[0].body.chat_id).toBe(1007)
      // foydalanuvchi matni HTML sifatida talqin qilinmaydi
      expect(sent[0].body.text).toContain('<b>Ali &lt;b&gt;</b> (@ali)')
      expect(sent[0].body.text).toContain('Narx &lt;qancha&gt;?')
      expect(sent[0].body.text).toContain('📚 Buxgalteriya')
      expect(await one(`SELECT thread_id FROM chat_tg_links WHERE tg_chat_id = 1007 AND tg_message_id = 777`)).toEqual({ thread_id: threadId })
    })

    it('admin bot xabariga reply qilsa, javob saytdagi chatga tushadi', async () => {
      await call('POST', '/chat/operator', { courseId: 10 })
      const threadId = await threadIdOf(1)
      const now = new Date().toISOString()
      await run(`INSERT INTO chat_tg_links (tg_chat_id, tg_message_id, thread_id, created_at) VALUES (1007, 777, ?1, ?2)`, threadId, now)

      expect(await text(await tg({ text: 'Hozir karta raqamini yuboraman', reply_to_message: { message_id: 777 } }))).toContain('Javob saytdagi chatga yuborildi')
      expect(await one(`SELECT sender, body FROM chat_messages WHERE thread_id = ?1 ORDER BY id DESC LIMIT 1`, threadId)).toEqual({ sender: 'operator', body: 'Hozir karta raqamini yuboraman' })
      expect(await one(`SELECT unread_user, unread_admin, mode FROM chat_threads WHERE id = ?1`, threadId)).toEqual({ unread_user: 1, unread_admin: 0, mode: 'operator' })

      // oddiy foydalanuvchi shu xabar raqamiga reply qilsa ham chatga yozolmaydi
      await run(`INSERT INTO chat_tg_links (tg_chat_id, tg_message_id, thread_id, created_at) VALUES (1002, 777, ?1, ?2)`, threadId, now)
      const before = await one<{ n: number }>(`SELECT COUNT(*) AS n FROM chat_messages`)
      expect(await text(await tg({ text: 'Men adminman', reply_to_message: { message_id: 777 } }, 1002))).toContain('Telegram orqali kirish')
      expect(await one(`SELECT COUNT(*) AS n FROM chat_messages`)).toEqual(before)
      // bog'lanmagan xabarga reply: oddiy salomlashuv
      expect(await text(await tg({ text: 'Salom', reply_to_message: { message_id: 1 } }))).toContain('Telegram orqali kirish')
    })

    it('/online va /offline faqat adminda ishlaydi', async () => {
      expect(await text(await tg({ text: '/online' }))).toContain('onlaynsiz')
      expect((await operatorStatus(db)).manual).toBe(true)
      expect(await text(await tg({ text: '/offline' }))).toContain('oflaynsiz')
      expect((await operatorStatus(db)).manual).toBe(false)
      await tg({ text: '/online' }, 1002)
      expect((await operatorStatus(db)).manual).toBe(false)
    })
  })

  describe("e'lonlar", () => {
    it("admin yozadi; auditoriyaga qarab qo'ng'iroqchada chiqadi; o'chirilsa yo'qoladi", async () => {
      expect((await call('POST', '/admin/announcements', { title: 'x' })).status).toBe(403)
      current = ADMIN
      expect((await call('POST', '/admin/announcements', { title: '  ' })).status).toBe(400)
      const a = await call<{ data: { id: number } }>('POST', '/admin/announcements', { title: 'Sayt yangilandi', body: 'Endi sertifikat bor.', audience: 'all' })
      expect(a.status).toBe(201)
      await call('POST', '/admin/announcements', { title: 'Ustozlar uchun', audience: 'teachers' })
      await call('POST', '/admin/announcements', { title: 'Boshqa auditoriya', audience: 'hackers' })
      expect(await one(`SELECT audience FROM announcements WHERE title = 'Boshqa auditoriya'`)).toEqual({ audience: 'all' })

      const titles = async (u: SessionUser) =>
        (await loadNotifications(db, u, 'uz')).items
          .filter((i) => i.kind === 'announcement')
          .map((i) => i.title)
          .sort()
      expect(await titles(STUDENT)).toEqual(['Boshqa auditoriya', 'Sayt yangilandi'])
      expect(await titles(as(9, 'teacher'))).toEqual(['Boshqa auditoriya', 'Sayt yangilandi', 'Ustozlar uchun'])
      const item = (await loadNotifications(db, STUDENT, 'uz')).items.find((i) => i.title === 'Sayt yangilandi')
      expect(item).toMatchObject({ kind: 'announcement', body: 'Endi sertifikat bor.', href: '', unread: true })

      expect((await call('DELETE', `/admin/announcements/${a.json.data.id}`)).status).toBe(200)
      expect(await titles(STUDENT)).toEqual(['Boshqa auditoriya'])
      // eski e'lon (30 kundan oshgan) ko'rinmaydi
      await run(`UPDATE announcements SET created_at = ?1`, new Date(Date.now() - 40 * 86_400_000).toISOString())
      expect(await titles(STUDENT)).toEqual([])
    })
  })
})
