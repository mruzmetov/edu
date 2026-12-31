import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv, SessionUser } from '../lib/session'
import { createTestD1 } from '../testing/d1'
import { labs } from './labs'

const probe = await createTestD1()

describe.skipIf(!probe)('Test vaqti serverda tekshiriladi', () => {
  let db: D1Database
  let current: SessionUser | null
  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      c.set('user', current)
      await next()
    })
    .route('/labs', labs)
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await app.request(path, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }, { DB: db } as unknown as Env)
    return { status: res.status, json: (await res.json()) as Record<string, unknown> }
  }
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const row = () => db.prepare(`SELECT test_attempts AS n, test_started_at AS at FROM lab_progress WHERE user_id = 1 AND lab_id = 101`).first<{ n: number; at: string | null }>()
  const as = (id: number, role: SessionUser['role']): SessionUser => ({ id, telegramId: 1000 + id, firstName: 'Ali', lastName: null, username: null, role, locale: 'uz' })
  /** Test shuncha soniya oldin boshlangan */
  const startedAgo = (sec: number) => run(`UPDATE lab_progress SET test_started_at = ?1 WHERE user_id = 1 AND lab_id = 101`, new Date(Date.now() - sec * 1000).toISOString())
  const GOOD = { answers: { 1: 0, 2: 1 } }

  beforeEach(async () => {
    db = (await createTestD1())!
    await run(`INSERT INTO users (id, telegram_id, first_name, role) VALUES (1, 1001, 'Ali', 'student'), (7, 1007, 'Admin', 'admin')`)
    await run(`INSERT INTO courses (id, slug, title_uz, is_published) VALUES (10, 'kurs', 'Kurs', 1)`)
    await run(`INSERT INTO labs (id, course_id, title_uz, is_published, sort_order) VALUES (101, 10, 'Dars', 1, 1), (102, 10, 'Testsiz', 1, 2), (103, 10, 'Qoralama', 0, 3)`)
    await run(`INSERT INTO lab_questions (id, lab_id, prompt_uz, options_json, correct_index, sort_order) VALUES (1, 101, 'S1', '["a","b"]', 0, 1), (2, 101, 'S2', '["a","b"]', 1, 2), (3, 103, 'S3', '["a","b"]', 0, 1)`)
    current = as(1, 'student')
  })

  it("boshlanmagan testga javob qabul qilinmaydi va urinish hisoblanmaydi", async () => {
    expect(await call('POST', '/labs/101/test', GOOD)).toEqual({ status: 409, json: { error: 'test_not_started' } })
    expect((await row())?.n ?? 0).toBe(0)
  })

  it('har savolga 30 soniya; qayta boshlash (sahifani yangilash) vaqtni qaytarmaydi', async () => {
    const first = await call('POST', '/labs/101/test/start')
    expect([first.status, first.json.leftSec, first.json.questionSec]).toEqual([200, 60, 30])
    await startedAgo(40)
    const at = (await row())!.at
    const again = await call('POST', '/labs/101/test/start')
    expect(again.json.startedAt).toBe(at)
    expect(again.json.leftSec as number).toBeGreaterThanOrEqual(18)
    expect(again.json.leftSec as number).toBeLessThanOrEqual(20)
  })

  it("muddat ichida (yo'ldagi kechikish bilan) baholanadi, undan keyin yo'q; natijadan keyin urinish yopiladi", async () => {
    await call('POST', '/labs/101/test/start')
    await startedAgo(80)
    expect(await call('POST', '/labs/101/test', GOOD)).toEqual({ status: 409, json: { error: 'test_expired' } })
    expect((await row())!.n).toBe(0)
    // Muddati o'tgan urinish o'rniga yangisi boshlanadi
    expect((await call('POST', '/labs/101/test/start')).json.leftSec).toBe(60)
    await startedAgo(65)
    expect((await call('POST', '/labs/101/test', GOOD)).json).toMatchObject({ passed: true, percent: 100 })
    expect(await row()).toEqual({ n: 1, at: null })
    expect((await call('POST', '/labs/101/test', GOOD)).json).toEqual({ error: 'test_not_started' })
  })

  it("javobsiz savol xato hisoblanadi; yiqilgandan keyin kutish vaqtida boshlab bo'lmaydi", async () => {
    await call('POST', '/labs/101/test/start')
    expect((await call('POST', '/labs/101/test', { answers: { 1: 0 } })).json).toMatchObject({ correct: 1, total: 2, passed: false })
    expect(await call('POST', '/labs/101/test/start')).toMatchObject({ status: 429, json: { error: 'test_cooldown' } })
  })

  it("savolsiz dars va sinov rejimi: sinovda vaqt bazaga yozilmaydi", async () => {
    current = as(7, 'admin')
    expect(await call('POST', '/labs/102/test/start')).toEqual({ status: 400, json: { error: 'no_questions' } })
    expect((await call('POST', '/labs/103/test/start')).json).toMatchObject({ leftSec: 30 })
    expect((await call('POST', '/labs/103/test', { answers: { 3: 0 } })).json).toMatchObject({ passed: true, trial: true })
    expect(await db.prepare(`SELECT COUNT(*) AS n FROM lab_progress WHERE lab_id = 103`).first()).toEqual({ n: 0 })
    current = as(1, 'student')
    expect((await call('POST', '/labs/103/test/start')).status).toBe(404)
  })
})
