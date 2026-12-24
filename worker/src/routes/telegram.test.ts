import { beforeEach, describe, expect, it } from 'vitest'
import type { Env } from '../env'
import { createTestD1 } from '../testing/d1'
import { telegram } from './telegram'

const SECRET = 'test-webhook-secret-1234'
const probe = await createTestD1()

describe.skipIf(!probe)('Telegram webhook', () => {
  let db: D1Database
  let env: Env

  const send = (text: string, from: Partial<{ id: number; language_code: string }> = {}, secret = SECRET) =>
    telegram.request(
      '/webhook',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': secret },
        body: JSON.stringify({
          update_id: 1,
          message: { message_id: 1, text, chat: { id: from.id ?? 555, type: 'private' }, from: { id: from.id ?? 555, is_bot: false, first_name: 'Ali', language_code: from.language_code } },
        }),
      },
      env,
    )
  const replyText = async (res: Response) => ((await res.json()) as { text: string }).text
  const addUser = (tg: number, blocked = 0) =>
    db.prepare(`INSERT INTO users (telegram_id, first_name, is_blocked) VALUES (?1, 'Ali', ?2)`).bind(tg, blocked).run()
  const newRequest = async (id: string) =>
    db.prepare(`INSERT INTO login_requests (id, ip_hash, expires_at) VALUES (?1, 'x', ?2)`).bind(id, new Date(Date.now() + 600_000).toISOString()).run()

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db, TELEGRAM_WEBHOOK_SECRET: SECRET } as unknown as Env
  })

  it("maxfiy sarlavhasiz so'rov rad etiladi", async () => {
    expect((await send('/help', {}, 'wrong')).status).toBe(403)
  })

  it("/admin endi rol bermaydi: oddiy salomlashuv qaytadi", async () => {
    await addUser(555)
    const res = await send('/admin any-secret-word')
    expect(await replyText(res)).toContain('Telegram orqali kirish')
    const u = await db.prepare(`SELECT role FROM users WHERE telegram_id = 555`).first<{ role: string }>()
    expect(u!.role).toBe('student')
  })

  it("/stop va /resume eslatmalarni o'chiradi va yoqadi", async () => {
    await addUser(555)
    expect(await replyText(await send('/stop'))).toContain("o'chirildi")
    expect((await db.prepare(`SELECT reminders_off AS v FROM users WHERE telegram_id = 555`).first<{ v: number }>())!.v).toBe(1)
    // Saytda saqlangan til Telegram ilovasi tilidan ustun
    expect(await replyText(await send('/resume', { language_code: 'ru' }))).toContain('yoqildi')
    expect((await db.prepare(`SELECT reminders_off AS v FROM users WHERE telegram_id = 555`).first<{ v: number }>())!.v).toBe(0)
    await db.prepare(`UPDATE users SET locale = 'ru' WHERE telegram_id = 555`).run()
    expect(await replyText(await send('/stop'))).toContain('отключены')
    expect(await replyText(await send('/resume'))).toContain('включены')
  })

  it("saytga kirmagan foydalanuvchiga /stop tushuntirish beradi", async () => {
    expect(await replyText(await send('/stop'))).toContain('saytga kirmagansiz')
  })

  it('kirish kodi avvalgidek yuboriladi', async () => {
    await newRequest('abcdefghijklmnop1234')
    const text = await replyText(await send('/start abcdefghijklmnop1234'))
    expect(text).toMatch(/<code>\d{6}<\/code>/)
    const req = await db.prepare(`SELECT telegram_id, code_hash FROM login_requests WHERE id = 'abcdefghijklmnop1234'`).first<{ telegram_id: number; code_hash: string }>()
    expect(req!.telegram_id).toBe(555)
    expect(req!.code_hash).toBeTruthy()
  })

  it('bloklangan foydalanuvchiga kod yuborilmaydi va sababi aytiladi', async () => {
    await addUser(555, 1)
    await newRequest('abcdefghijklmnop1234')
    const text = await replyText(await send('/start abcdefghijklmnop1234'))
    expect(text).toContain('bloklangan')
    expect(text).not.toMatch(/\d{6}/)
    const req = await db.prepare(`SELECT code_hash FROM login_requests WHERE id = 'abcdefghijklmnop1234'`).first<{ code_hash: string | null }>()
    expect(req!.code_hash).toBeNull()
  })
})

describe('/setup', () => {
  const env = { TELEGRAM_WEBHOOK_SECRET: SECRET, TELEGRAM_BOT_TOKEN: 'x' } as unknown as Env

  it("GET kalitsiz forma ko'rsatadi, ?key= bilan hech narsa qilmaydi", async () => {
    const res = await telegram.request(`/setup?key=${SECRET}`, {}, env)
    expect(res.status).toBe(200)
    expect(await res.text()).toContain('<form method="post"')
  })

  it("POST noto'g'ri kalit bilan rad etiladi", async () => {
    const res = await telegram.request('/setup', { method: 'POST', body: new URLSearchParams({ key: 'wrong-key-wrong-key' }) }, env)
    expect(res.status).toBe(403)
  })

  it("GET yetishmayotgan secretlarni ko'rsatadi, qiymatlarni esa oshkor qilmaydi", async () => {
    const html = await (await telegram.request('/setup', {}, { TELEGRAM_BOT_TOKEN: 'secret-token-value' } as unknown as Env)).text()
    expect(html).toContain('❌ <code>TELEGRAM_WEBHOOK_SECRET</code>')
    expect(html).toContain('✅ <code>TELEGRAM_BOT_TOKEN</code>')
    expect(html).not.toContain('secret-token-value')
  })

  it("POST bot nomi tokenga mos kelmasa, buni aniq aytadi", async () => {
    const real = globalThis.fetch
    globalThis.fetch = (async (url: string) =>
      Response.json(String(url).endsWith('/getMe') ? { ok: true, result: { username: 'real_bot' } } : { ok: true, result: {} })) as typeof fetch
    try {
      const res = await telegram.request(
        'https://edu.example/setup',
        { method: 'POST', body: new URLSearchParams({ key: SECRET }) },
        { ...env, TELEGRAM_BOT_USERNAME: 'other_bot' },
      )
      expect(res.status).toBe(502)
      expect(await res.text()).toContain('"real_bot"')
    } finally {
      globalThis.fetch = real
    }
  })
})
