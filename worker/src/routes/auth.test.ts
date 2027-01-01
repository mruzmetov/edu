import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import { type AppEnv, loadUser } from '../lib/session'
import { createTestD1 } from '../testing/d1'
import { MAX_REQUESTS_PER_IP, auth } from './auth'

const probe = await createTestD1()

describe.skipIf(!probe)("Kirish so'rovi: bitta internetdan ko'p o'quvchi", () => {
  let env: Env
  const app = new Hono<AppEnv>().route('/auth', auth)
  const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext
  const start = (ip: string) => app.request('/auth/telegram/start', { method: 'POST', headers: { 'cf-connecting-ip': ip } }, env, ctx)

  beforeEach(async () => {
    env = { DB: (await createTestD1())!, TELEGRAM_BOT_USERNAME: 'sinov_bot' } as unknown as Env
  })

  it("bitta Wi-Fi'dagi 30 o'quvchili sinf to'liq kira oladi", async () => {
    expect(MAX_REQUESTS_PER_IP).toBeGreaterThanOrEqual(40)
    for (let i = 0; i < 30; i++) {
      const res = await start('10.0.0.1')
      expect(res.status).toBe(200)
      const body = (await res.json()) as { requestId: string; botUrl: string }
      expect(body.botUrl).toBe(`https://t.me/sinov_bot?start=${body.requestId}`)
    }
  })

  it("chegaradan oshgan so'rov rad etiladi, boshqa manzilga esa ta'sir qilmaydi", async () => {
    for (let i = 0; i < MAX_REQUESTS_PER_IP; i++) expect((await start('10.0.0.2')).status).toBe(200)
    const over = await start('10.0.0.2')
    expect(over.status).toBe(429)
    expect(await over.json()).toEqual({ error: 'rate_limited' })
    expect((await start('10.0.0.3')).status).toBe(200)
  })

  it("bot sozlanmagan bo'lsa tushunarli xato qaytadi", async () => {
    env = { ...env, TELEGRAM_BOT_USERNAME: '' } as Env
    expect((await start('10.0.0.4')).status).toBe(503)
  })
})

describe.skipIf(!probe)("admin.trymerge.uz dan kodsiz o'tish", () => {
  const good = 'a'.repeat(64)
  const app = new Hono<AppEnv>().use('*', loadUser).route('/auth', auth)
  const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext
  let env: Env
  let asked: string[]
  const enter = (token: string, e: Env = env) => app.request(`/auth/trymerge?t=${token}`, {}, e, ctx)
  const roleOf = async (res: Response) => {
    const cookie = res.headers.get('set-cookie')?.split(';')[0] ?? ''
    const me = (await (await app.request('/auth/me', { headers: { cookie } }, env, ctx)).json()) as { user: { role: string; firstName: string } | null }
    return me.user && `${me.user.firstName}:${me.user.role}`
  }

  beforeEach(async () => {
    const DB = (await createTestD1())!
    asked = []
    env = {
      DB, ADMIN_TELEGRAM_IDS: '900',
      TRYMERGE: { redeem: async (p: string, t: string) => { asked.push(p); return p === 'zinnuraxon-edu' && t === good } },
    } as unknown as Env
    const add = (tg: number, name: string, role: string) => DB.prepare(`INSERT INTO users (telegram_id, first_name, role) VALUES (?1, ?2, ?3)`).bind(tg, name, role).run()
    await add(500, 'Talaba', 'student')
    await add(600, 'Begona', 'admin') // roli admin, lekin ro'yxatda yo'q
    await add(900, 'Egasi', 'admin')
  })

  it("to'g'ri ruxsat ro'yxatdagi admin sessiyasini ochadi", async () => {
    const res = await enter(good)
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe('/admin')
    expect(await roleOf(res)).toBe('Egasi:admin')
    expect(asked).toEqual(['zinnuraxon-edu'])
  })

  it("noto'g'ri ruxsat, ulanish yo'qligi yoki xato sessiya bermaydi", async () => {
    const broken = { ...env, TRYMERGE: { redeem: async () => { throw new Error('uzildi') } } } as unknown as Env
    for (const res of [await enter('b'.repeat(64)), await enter(''), await enter(good, { ...env, TRYMERGE: undefined }), await enter(good, broken)]) {
      expect(res.status).toBe(303)
      expect(res.headers.get('set-cookie')).toBeNull()
    }
  })

  it('bloklangan yoki roli olingan hisob ochilmaydi', async () => {
    await env.DB.prepare(`UPDATE users SET is_blocked = 1 WHERE telegram_id = 900`).run()
    expect((await enter(good)).headers.get('set-cookie')).toBeNull()
    await env.DB.prepare(`UPDATE users SET is_blocked = 0, role = 'student' WHERE telegram_id = 900`).run()
    expect((await enter(good)).headers.get('set-cookie')).toBeNull()
  })
})
