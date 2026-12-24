import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv, SessionUser } from '../lib/session'
import { ensureThread, MANUAL_TTL_MS, notifyUserOfReply, operatorStatus, setOperatorManual, USER_SEEN_FRESH_MS } from '../lib/chat'
import { loadNotifications } from '../lib/notifications'
import { CHANNEL_USER_ID, eventMessage, formatWhen, movedMessage, sendReminders, type SendResult } from '../reminders'
import { createTestD1 } from '../testing/d1'
import { adminChat } from './adminChat'
import { auth } from './auth'
import { calendar } from './calendar'
import { chat, GUEST_DAILY, GUEST_IP_DAILY, tashkentDay, USER_DAILY } from './chat'
import { telegram } from './telegram'

/**
 * Tekshiruv ro'yxati, 5-bosqich: chat va eslatmalar (B1–B8).
 */
const probe = await createTestD1()
const SECRET = 'test-webhook-secret-1234'
const NOW = new Date('2026-03-10T08:00:00.000Z')
const inHours = (h: number, from = NOW) => new Date(from.getTime() + h * 3_600_000).toISOString()

describe('B8. Kun bo\'yi tadbirda soat ko\'rsatilmaydi', () => {
  const e = { id: 1, title: 'Olimpiada', kind: 'event', starts_at: '2026-12-24T03:28:00.000Z', location_url: null, audience: 'all', course_id: null }

  it("vaqtli tadbirda soat bor, kun bo'yi tadbirda faqat sana", () => {
    expect(formatWhen(e.starts_at, 'uz')).toMatch(/08:28/)
    const allDay = formatWhen(e.starts_at, 'uz', true)
    expect(allDay).not.toMatch(/\d{2}:\d{2}/)
    expect(allDay).toContain('24')
    expect(allDay).toContain("kun bo'yi")
    expect(formatWhen(e.starts_at, 'ru', true)).toContain('весь день')
  })

  it("eslatma va «vaqti o'zgardi» xabari ham shunga amal qiladi", () => {
    expect(eventMessage({ ...e, all_day: 1 }, 'uz')).not.toMatch(/\d{2}:\d{2}/)
    expect(eventMessage({ ...e, all_day: 0 }, 'uz')).toMatch(/08:28/)
    expect(movedMessage({ ...e, all_day: 1 }, 'ru')).toContain('весь день')
    expect(movedMessage({ ...e, title: 'A <b>' }, 'uz')).toContain('A &lt;b&gt;')
  })
})

describe('B7. Kunlik limit kuni Toshkent vaqti bo\'yicha', () => {
  it('yarim tun Toshkent vaqtida almashadi', () => {
    expect(tashkentDay(new Date('2026-03-10T18:59:00.000Z'))).toEqual({ day: '2026-03-10', startIso: '2026-03-09T19:00:00.000Z' })
    expect(tashkentDay(new Date('2026-03-10T19:30:00.000Z'))).toEqual({ day: '2026-03-11', startIso: '2026-03-10T19:00:00.000Z' })
  })
})

describe.skipIf(!probe)('5-bosqich: chat va eslatmalar', () => {
  let db: D1Database
  let env: Env
  let current: SessionUser | null
  let background: Promise<unknown>[]
  let aiCalls: number

  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      c.set('user', current)
      await next()
    })
    .route('/chat', chat)
    .route('/admin/chat', adminChat)
    .route('/calendar', calendar)
    .route('/auth', auth)

  const ctx = { waitUntil: (p: Promise<unknown>) => void background.push(p), passThroughOnException: () => {} } as unknown as ExecutionContext
  const call = async <T = Record<string, unknown>>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await app.request(
      `https://zinnuraxon.uz${path}`,
      { method, headers: { 'content-type': 'application/json', 'cf-connecting-ip': '1.1.1.1', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) },
      env,
      ctx,
    )
    return { status: res.status, json: (await res.json()) as T }
  }
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const one = <T = Record<string, unknown>>(sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).first<T>()
  const all = async <T = Record<string, unknown>>(sql: string, ...p: unknown[]) => (await db.prepare(sql).bind(...p).all<T>()).results
  const as = (id: number, role: SessionUser['role'], locale: 'uz' | 'ru' = 'uz'): SessionUser => ({ id, telegramId: 1000 + id, firstName: 'Ali', lastName: null, username: null, role, locale })
  const STUDENT = as(1, 'student')
  const ADMIN = as(7, 'admin')

  beforeEach(async () => {
    db = (await createTestD1())!
    background = []
    aiCalls = 0
    env = {
      DB: db,
      TELEGRAM_WEBHOOK_SECRET: SECRET,
      TELEGRAM_BOT_USERNAME: 'sinov_bot',
      AI: {
        run: async () => {
          aiCalls++
          return { choices: [{ message: { content: 'Javob' } }] }
        },
      },
    } as unknown as Env
    await run(`INSERT INTO users (id, telegram_id, first_name, role, locale) VALUES (1, 1001, 'Ali', 'student', 'uz'), (2, 1002, 'Olga', 'student', 'ru'), (7, 1007, 'Admin', 'admin', 'uz')`)
    current = STUDENT
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe("B1. Vaqti o'zgargan tadbir", () => {
    let outbox: { chat: number | string; text: string }[]
    let answer: (chat: number | string) => SendResult
    const remind = (now = NOW) =>
      sendReminders(
        { ...env, TELEGRAM_BOT_TOKEN: 'test' } as Env,
        async (chatId, text) => {
          outbox.push({ chat: chatId, text })
          return answer(chatId)
        },
        now,
      )
    const addEvent = async (startsAt: string, allDay = 0) =>
      (await db.prepare(`INSERT INTO events (title, starts_at, audience, kind, all_day, created_by) VALUES ('Jonli dars', ?1, 'students', 'live', ?2, 7) RETURNING id`).bind(startsAt, allDay).first<{ id: number }>())!.id
    const move = (id: number, startsAt: string, extra: Record<string, unknown> = {}) =>
      call<{ ok: boolean; moved: boolean }>('PUT', `/calendar/events/${id}`, { title: 'Jonli dars', kind: 'live', audience: 'students', startsAt, ...extra })
    const refs = () => all<{ user_id: number; ref: string }>(`SELECT user_id, ref FROM reminder_log ORDER BY user_id, ref`)

    beforeEach(() => {
      outbox = []
      answer = () => 'ok'
      current = ADMIN
    })

    it("eslatma olganlarga «vaqti o'zgardi» boradi, yangi vaqt yaqinlashganda eslatma qayta yuboriladi", async () => {
      const id = await addEvent(inHours(2))
      expect(await remind()).toBe(2)
      outbox = []

      const r = await move(id, inHours(26))
      expect(r.json).toEqual({ ok: true, moved: true })
      expect(await refs()).toEqual([
        { user_id: 1, ref: `moved:${id}` },
        { user_id: 2, ref: `moved:${id}` },
      ])

      expect(await remind()).toBe(2)
      const uz = outbox.find((m) => m.chat === 1001)!.text
      expect(uz).toContain("Vaqti o'zgardi")
      expect(uz).toContain('Yangi vaqt')
      expect(uz).toContain('Jonli dars')
      // foydalanuvchi tilida
      expect(outbox.find((m) => m.chat === 1002)!.text).toContain('Время изменилось')
      expect(await refs()).toEqual([])
      outbox = []
      // yangi vaqt hali uzoq: takror xabar yo'q
      expect(await remind()).toBe(0)

      // yangi vaqtga 2 soat qolganda odatdagi eslatma yana boradi
      const later = new Date(NOW.getTime() + 24 * 3_600_000)
      expect(await remind(later)).toBe(2)
      expect(outbox.every((m) => !m.text.includes("o'zgardi") && !m.text.includes('изменилось'))).toBe(true)
      expect(outbox[0].text).toMatch(/Jonli dars|Живое занятие/)
    })

    it("yangi vaqt allaqachon eslatma oynasida bo'lsa, bitta xabar yetarli", async () => {
      const id = await addEvent(inHours(2))
      await remind()
      outbox = []
      await move(id, inHours(1))
      expect(await remind()).toBe(2)
      expect(outbox.every((m) => /o'zgardi|изменилось/.test(m.text))).toBe(true)
      outbox = []
      expect(await remind()).toBe(0)
      expect((await refs()).map((r) => r.ref)).toEqual([`event:${id}`, `event:${id}`])
    })

    it("faqat nomi o'zgarsa yoki hali hech kim eslatma olmagan bo'lsa, xabar yuborilmaydi", async () => {
      const id = await addEvent(inHours(2))
      await remind()
      outbox = []
      expect((await call<{ moved: boolean }>('PUT', `/calendar/events/${id}`, { title: 'Yangi nom', kind: 'live', audience: 'students', startsAt: inHours(2) })).json.moved).toBe(false)
      expect(await remind()).toBe(0)

      const fresh = await addEvent(inHours(30))
      expect((await move(fresh, inHours(40))).json.moved).toBe(true)
      expect(await remind()).toBe(0)
    })

    it("soatli tadbir kun bo'yi tadbirga aylansa ham vaqt o'zgargan hisoblanadi", async () => {
      const id = await addEvent(inHours(2))
      await remind()
      outbox = []
      expect((await move(id, inHours(2), { allDay: true })).json.moved).toBe(true)
      await remind()
      expect(outbox[0].text).toContain("kun bo'yi")
    })

    it("/stop yozgan foydalanuvchi va o'chirilgan tadbir: xabar yo'q, kutayotgan yozuv tozalanadi", async () => {
      const id = await addEvent(inHours(2))
      await remind()
      outbox = []
      await move(id, inHours(26))
      await run(`UPDATE users SET reminders_off = 1 WHERE id = 1`)
      expect(await remind()).toBe(1)
      expect(outbox.map((m) => m.chat)).toEqual([1002])
      expect(await refs()).toEqual([])

      const gone = await addEvent(inHours(2))
      await run(`UPDATE users SET reminders_off = 0 WHERE id = 1`)
      await remind()
      await move(gone, inHours(26))
      await call('DELETE', `/calendar/events/${gone}`)
      outbox = []
      expect(await remind()).toBe(0)
      expect((await refs()).some((r) => r.ref.startsWith('moved:'))).toBe(false)
    })

    it("Telegram vaqtincha javob bermasa, xabar keyingi safar qayta yuboriladi", async () => {
      const id = await addEvent(inHours(2))
      await remind()
      await move(id, inHours(26))
      outbox = []
      answer = () => 'retry'
      await remind()
      expect((await refs()).length).toBe(2)
      answer = () => 'ok'
      outbox = []
      expect(await remind()).toBe(2)
      expect(await refs()).toEqual([])
    })

    it("kanalga chiqqan «Hamma uchun» tadbir: o'zgarish ham kanalga bitta post bo'lib chiqadi", async () => {
      const channel = '-1001234567890'
      const withChannel = (now = NOW) =>
        sendReminders({ ...env, TELEGRAM_BOT_TOKEN: 'test', TELEGRAM_CHANNEL_ID: channel } as Env, async (chatId, text) => (outbox.push({ chat: chatId, text }), 'ok'), now)
      const id = (await db.prepare(`INSERT INTO events (title, starts_at, audience, kind, created_by) VALUES ('E''lon', ?1, 'all', 'announcement', 7) RETURNING id`).bind(inHours(1)).first<{ id: number }>())!.id
      expect(await withChannel()).toBe(1)
      outbox = []
      await call('PUT', `/calendar/events/${id}`, { title: "E'lon", kind: 'announcement', audience: 'all', startsAt: inHours(30) })
      expect(await refs()).toEqual([{ user_id: CHANNEL_USER_ID, ref: `moved:${id}` }])
      expect(await withChannel()).toBe(1)
      expect(outbox[0].chat).toBe(channel)
      expect(outbox[0].text).toContain("Vaqti o'zgardi")
      expect(outbox[0].text).not.toContain('/stop')
    })
  })

  describe("B3. Qo'lda yoqilgan «onlayn» o'zi o'chadi", () => {
    it('12 soatdan keyin oflayn; qayta yoqilsa muddat uzayadi', async () => {
      const t0 = new Date('2026-03-10T08:00:00.000Z')
      await setOperatorManual(db, true, t0)
      const soon = await operatorStatus(db, new Date(t0.getTime() + 60_000))
      expect(soon).toMatchObject({ online: true, manual: true })
      expect(soon.manualUntil).toBe(new Date(t0.getTime() + MANUAL_TTL_MS).toISOString())
      expect(await operatorStatus(db, new Date(t0.getTime() + MANUAL_TTL_MS - 1000))).toMatchObject({ online: true, manual: true })
      // 30 kun emas, 12 soatdan keyinoq o'chadi
      expect(await operatorStatus(db, new Date(t0.getTime() + MANUAL_TTL_MS + 1000))).toEqual({ online: false, manual: false, manualUntil: null, panel: false })

      const t1 = new Date(t0.getTime() + 11 * 3_600_000)
      await setOperatorManual(db, true, t1)
      expect((await operatorStatus(db, new Date(t0.getTime() + MANUAL_TTL_MS + 1000))).online).toBe(true)
      await setOperatorManual(db, false, t1)
      expect((await operatorStatus(db, t1)).online).toBe(false)
    })

    it('bot /online javobida muddat aytiladi', async () => {
      const res = await telegram.request(
        '/webhook',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': SECRET },
          body: JSON.stringify({ update_id: 1, message: { message_id: 1, text: '/online', chat: { id: 1007, type: 'private' }, from: { id: 1007, is_bot: false, first_name: 'Admin' } } }),
        },
        env,
      )
      expect(((await res.json()) as { text: string }).text).toContain('12 soatdan keyin')
      expect((await operatorStatus(db)).manual).toBe(true)
    })
  })

  describe("B4. Operator javobi Telegram'ga ham boradi", () => {
    let sent: { chat_id: number; text: string }[]
    let ok: boolean
    const fetcher = (async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)))
      return new Response(JSON.stringify({ ok }), { status: ok ? 200 : 500 })
    }) as unknown as typeof fetch
    const tokenEnv = () => ({ DB: db, TELEGRAM_BOT_TOKEN: 'TEST' })
    const notify = (threadId: number, text = 'Karta raqamini yubordim', now = new Date()) => notifyUserOfReply(tokenEnv(), { threadId, text, origin: 'https://zinnuraxon.uz' }, fetcher, now)

    beforeEach(() => {
      sent = []
      ok = true
    })

    it("foydalanuvchi chatni ochmagan bo'lsa xabar oladi; bitta yo'qlik davrida faqat bir marta", async () => {
      const thread = await ensureThread(db, 1)
      await run(`UPDATE chat_threads SET user_seen_at = NULL WHERE id = ?1`, thread.id)
      expect(await notify(thread.id, 'Narx <1> million')).toBe(true)
      expect(sent).toHaveLength(1)
      expect(sent[0].chat_id).toBe(1001)
      expect(sent[0].text).toContain('operatori javob berdi')
      expect(sent[0].text).toContain('Narx &lt;1&gt; million')
      expect(sent[0].text).toContain('https://zinnuraxon.uz/?chat=1')
      // operator ketma-ket yozsa ham ikkinchi xabar bormaydi
      expect(await notify(thread.id)).toBe(false)
      expect(sent).toHaveLength(1)
    })

    it("chat oynasi ochiq turganda xabar bormaydi; yopilgach yana boradi", async () => {
      await call('POST', '/chat/operator', {})
      const thread = await ensureThread(db, 1)
      await call('GET', '/chat')
      expect(await notify(thread.id)).toBe(false)
      const later = new Date(Date.now() + USER_SEEN_FRESH_MS + 5_000)
      expect(await notify(thread.id, 'Javob', later)).toBe(true)
      expect(await notify(thread.id, 'Yana', new Date(later.getTime() + 60_000))).toBe(false)
      // foydalanuvchi qaytib, o'qib, yana ketdi: keyingi javob haqida yana xabar oladi
      await run(`UPDATE chat_threads SET user_seen_at = ?2 WHERE id = ?1`, thread.id, new Date(later.getTime() + 120_000).toISOString())
      expect(await notify(thread.id, 'Uchinchi', new Date(later.getTime() + 600_000))).toBe(true)
      expect(sent).toHaveLength(2)
    })

    it("foydalanuvchi tilida; bloklangan, tokensiz yoki Telegram xatosida yuborilmaydi", async () => {
      const ru = await ensureThread(db, 2)
      await run(`UPDATE chat_threads SET user_seen_at = NULL`)
      expect(await notify(ru.id)).toBe(true)
      expect(sent[0].text).toContain('Оператор')
      expect(sent[0].chat_id).toBe(1002)

      const uz = await ensureThread(db, 1)
      await run(`UPDATE chat_threads SET user_seen_at = NULL`)
      expect(await notifyUserOfReply({ DB: db }, { threadId: uz.id, text: 'x', origin: 'https://zinnuraxon.uz' }, fetcher)).toBe(false)
      ok = false
      expect(await notify(uz.id)).toBe(false)
      // yuborilmagan xabar "yuborildi" deb belgilanmaydi: keyingi javobda qayta uriniladi
      ok = true
      expect(await notify(uz.id)).toBe(true)
      await run(`UPDATE users SET is_blocked = 1 WHERE id = 2`)
      await run(`UPDATE chat_threads SET user_notified_at = NULL`)
      expect(await notify(ru.id)).toBe(false)
    })

    it('paneldan yozilgan javob ham foydalanuvchiga yetkaziladi', async () => {
      vi.stubGlobal('fetch', fetcher)
      await call('POST', '/chat/operator', {})
      const thread = await ensureThread(db, 1)
      await run(`UPDATE chat_threads SET user_seen_at = NULL WHERE id = ?1`, thread.id)
      env = { ...env, TELEGRAM_BOT_TOKEN: 'TEST' } as Env
      current = ADMIN
      expect((await call('POST', `/admin/chat/threads/${thread.id}/messages`, { text: 'Assalomu alaykum' })).status).toBe(201)
      await Promise.all(background)
      const toUser = sent.filter((m) => m.chat_id === 1001)
      expect(toUser).toHaveLength(1)
      expect(toUser[0].text).toContain('Assalomu alaykum')
      expect(toUser[0].text).toContain('https://zinnuraxon.uz/?chat=1')
    })
  })

  describe("B5. AI ga qaytgan suhbat adminda kutib turmaydi", () => {
    it("«AI yordamchiga qaytish» o'qilmagan belgisini o'chiradi", async () => {
      await call('POST', '/chat/operator', {})
      await call('POST', '/chat/messages', { text: 'Savolim bor' })
      expect(await one(`SELECT unread_admin FROM chat_threads WHERE user_id = 1`)).toEqual({ unread_admin: 2 })
      expect((await loadNotifications(db, ADMIN, 'uz')).items.some((i) => i.kind === 'chat_waiting')).toBe(true)

      expect((await call<{ mode: string }>('POST', '/chat/ai')).json.mode).toBe('ai')
      expect(await one(`SELECT mode, unread_admin FROM chat_threads WHERE user_id = 1`)).toEqual({ mode: 'ai', unread_admin: 0 })
      expect((await loadNotifications(db, ADMIN, 'uz')).items.some((i) => i.kind === 'chat_waiting')).toBe(false)
      // yozishma saqlanadi: admin suhbatni ochib o'qiy oladi
      expect((await one<{ n: number }>(`SELECT COUNT(*) AS n FROM chat_messages`))!.n).toBeGreaterThan(0)
    })
  })

  describe('B6. Tanlangan til saqlanadi', () => {
    const tg = (text: string, from: { id: number; language_code?: string }) =>
      telegram.request(
        '/webhook',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': SECRET },
          body: JSON.stringify({ update_id: 1, message: { message_id: 1, text, chat: { id: from.id, type: 'private' }, from: { id: from.id, is_bot: false, first_name: 'Lola', language_code: from.language_code } } }),
        },
        env,
      )
    const text = async (res: Response) => ((await res.json()) as { text: string }).text
    const localeOf = async (tgId: number) => (await one<{ locale: string }>(`SELECT locale FROM users WHERE telegram_id = ?1`, tgId))?.locale
    const startLogin = async (lang?: unknown) => (await call<{ requestId: string }>('POST', '/auth/telegram/start', lang === undefined ? {} : { lang })).json.requestId

    it("sayt tili kirish so'roviga yoziladi; noto'g'ri qiymat e'tiborga olinmaydi", async () => {
      current = null
      const ru = await startLogin('ru')
      const none = await startLogin()
      const bad = await startLogin('de')
      expect(await one(`SELECT locale FROM login_requests WHERE id = ?1`, ru)).toEqual({ locale: 'ru' })
      expect(await one(`SELECT locale FROM login_requests WHERE id = ?1`, none)).toEqual({ locale: null })
      expect(await one(`SELECT locale FROM login_requests WHERE id = ?1`, bad)).toEqual({ locale: null })
    })

    it("kirish kodi sayt tilida keladi va til hisobga saqlanadi", async () => {
      current = null
      // Yangi foydalanuvchi, Telegram ilovasi o'zbekcha, sayt ruscha
      const id = await startLogin('ru')
      const code = await text(await tg(`/start ${id}`, { id: 2001 }))
      expect(code).toContain('Ваш код')
      expect(code).toMatch(/<code>\d{6}<\/code>/)
      expect(await localeOf(2001)).toBe('ru')

      // O'zbekcha saqlangan foydalanuvchi saytni ruschaga o'tkazib kirdi: til yangilanadi
      const id2 = await startLogin('ru')
      expect(await text(await tg(`/start ${id2}`, { id: 1001 }))).toContain('Ваш код')
      expect(await localeOf(1001)).toBe('ru')
    })

    it("saytda til tanlanmagan bo'lsa: saqlangan til, u ham bo'lmasa Telegram tili", async () => {
      current = null
      // Ruscha saqlangan foydalanuvchi yangi qurilmadan (til tanlanmagan) kiradi: ruscha qoladi
      const id = await startLogin()
      expect(await text(await tg(`/start ${id}`, { id: 1002, language_code: 'uz' }))).toContain('Ваш код')
      expect(await localeOf(1002)).toBe('ru')

      // O'zbekcha saqlangan foydalanuvchi, Telegram ilovasi ruscha: o'zbekcha
      const id2 = await startLogin()
      expect(await text(await tg(`/start ${id2}`, { id: 1001, language_code: 'ru' }))).toContain('kirish kodingiz')
      expect(await localeOf(1001)).toBe('uz')

      // Butunlay yangi foydalanuvchi: Telegram ilovasi tili
      const id3 = await startLogin()
      expect(await text(await tg(`/start ${id3}`, { id: 2002, language_code: 'ru' }))).toContain('Ваш код')
      expect(await localeOf(2002)).toBe('ru')
    })

    it("muddati tugagan havola va «hozirgina yuborildi» xabarlari ham foydalanuvchi tilida", async () => {
      current = null
      expect(await text(await tg('/start abcdefghijklmnop1234', { id: 1002 }))).toContain('истёк')
      expect(await text(await tg('/start abcdefghijklmnop1234', { id: 1001 }))).toContain('muddati tugagan')
      const id = await startLogin('ru')
      await tg(`/start ${id}`, { id: 1001 })
      expect(await text(await tg(`/start ${id}`, { id: 1001 }))).toContain('только что')
      expect(await text(await tg(`/start ${id}`, { id: 2003 }))).toContain('другого аккаунта')
    })

    it("saytda til almashtirilsa hisobga yoziladi", async () => {
      current = null
      expect((await call('POST', '/auth/locale', { locale: 'ru' })).status).toBe(401)
      current = STUDENT
      expect((await call('POST', '/auth/locale', { locale: 'de' })).status).toBe(400)
      expect((await call('POST', '/auth/locale', { locale: 'ru' })).json).toEqual({ locale: 'ru' })
      expect(await localeOf(1001)).toBe('ru')
      // boshqa foydalanuvchiga ta'sir qilmaydi
      expect(await localeOf(1007)).toBe('uz')
    })
  })

  describe('B7. AI limiti har foydalanuvchiga alohida', () => {
    it("kirgan foydalanuvchi: kunlik chegaradan keyin AI chaqirilmaydi, operator bilan yozishma cheklanmaydi", async () => {
      const thread = await ensureThread(db, 1)
      const today = new Date().toISOString()
      const yesterday = new Date(Date.now() - 30 * 3_600_000).toISOString()
      // kechagi javoblar hisobga kirmaydi
      for (let i = 0; i < USER_DAILY; i++) await run(`INSERT INTO chat_messages (thread_id, sender, body, created_at) VALUES (?1, 'ai', 'eski', ?2)`, thread.id, yesterday)
      expect((await call('POST', '/chat/messages', { text: 'Salom' })).status).toBe(200)
      expect(aiCalls).toBe(1)

      for (let i = 1; i < USER_DAILY; i++) await run(`INSERT INTO chat_messages (thread_id, sender, body, created_at) VALUES (?1, 'ai', 'javob', ?2)`, thread.id, today)
      const before = await one<{ n: number }>(`SELECT COUNT(*) AS n FROM chat_messages WHERE sender = 'user'`)
      const over = await call('POST', '/chat/messages', { text: 'Yana savol' })
      expect(over.status).toBe(429)
      expect(over.json).toEqual({ error: 'chat_daily_limit' })
      expect(aiCalls).toBe(1)
      expect(await one(`SELECT COUNT(*) AS n FROM chat_messages WHERE sender = 'user'`)).toEqual(before)

      // boshqa foydalanuvchining limiti alohida
      current = as(2, 'student', 'ru')
      expect((await call('POST', '/chat/messages', { text: 'Привет' })).status).toBe(200)

      // limit tugagan foydalanuvchi operatorga yoza oladi
      current = STUDENT
      expect((await call('POST', '/chat/operator', {})).status).toBe(200)
      expect((await call('POST', '/chat/messages', { text: 'Operator, yordam bering' })).status).toBe(200)
      expect(aiCalls).toBe(2)
    })

    it("mehmon: bitta Wi-Fi ortidagi har brauzerning o'z limiti bor", async () => {
      current = null
      const ask = (client: string) => call('POST', '/chat/messages', { text: 'Savol', client })
      for (let i = 0; i < GUEST_DAILY; i++) expect((await ask('brauzer-aaaa-1111')).status).toBe(200)
      const over = await ask('brauzer-aaaa-1111')
      expect(over.status).toBe(429)
      expect(over.json).toEqual({ error: 'chat_daily_limit' })
      // shu IP dagi boshqa o'quvchi bemalol so'raydi
      expect((await ask('brauzer-bbbb-2222')).status).toBe(200)
      // belgi yubormagan eski mijoz brauzer turi bo'yicha hisoblanadi
      expect((await call('POST', '/chat/messages', { text: 'Savol' }, { 'user-agent': 'Firefox' })).status).toBe(200)
    })

    it('mehmon: belgini almashtirib IP bo\'yicha umumiy chegaradan oshib bo\'lmaydi', async () => {
      current = null
      expect(GUEST_IP_DAILY).toBeGreaterThan(GUEST_DAILY * 5)
      const { day } = tashkentDay()
      const { sha256 } = await import('../lib/crypto')
      await run(`INSERT INTO chat_guest_usage (ip_hash, day, count) VALUES (?1, ?2, ?3)`, await sha256('chat:1.1.1.1'), day, GUEST_IP_DAILY)
      const over = await call('POST', '/chat/messages', { text: 'Savol', client: 'yangi-belgi-9999' })
      expect(over.status).toBe(429)
      expect(aiCalls).toBe(0)
      // boshqa IP ga ta'sir qilmaydi
      expect((await call('POST', '/chat/messages', { text: 'Savol', client: 'yangi-belgi-9999' }, { 'cf-connecting-ip': '2.2.2.2' })).status).toBe(200)
    })
  })
})
