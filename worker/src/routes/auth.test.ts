import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv } from '../lib/session'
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
