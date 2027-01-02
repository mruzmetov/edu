import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv, SessionUser } from '../lib/session'
import { createTestD1 } from '../testing/d1'
import { tashkentDay } from '../lib/gamification'
import { labs } from './labs'
import { leaderboard, review } from './learning'

const probe = await createTestD1()

describe.skipIf(!probe)("Takrorlash va reyting (haqiqiy sxemada)", () => {
  let db: D1Database
  let env: Env
  let current: SessionUser | null
  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      c.set('user', current)
      await next()
    })
    .route('/labs', labs)
    .route('/review', review)
    .route('/leaderboard', leaderboard)

  const req = (path: string, body?: unknown) =>
    app.request(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, env)
  const json = async <T = Record<string, unknown>>(res: Response) => (await res.json()) as T
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const asUser = (id: number, firstName: string, lastName: string | null): SessionUser => ({ id, telegramId: 1000 + id, firstName, lastName, username: null, role: 'student', locale: 'uz' })

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db } as unknown as Env
    await run(`INSERT INTO users (id, telegram_id, first_name, last_name, role) VALUES (1, 1001, 'Ali', 'Valiyev', 'student'), (2, 1002, 'Laylo', 'Karimova', 'student')`)
    await run(`INSERT INTO courses (id, slug, title_uz, is_published) VALUES (10, 'fizika', 'Fizika', 1)`)
    await run(`INSERT INTO labs (id, course_id, title_uz, is_published, pass_percent) VALUES (101, 10, 'Nyuton', 1, 50)`)
    await run(
      `INSERT INTO lab_questions (id, lab_id, prompt_uz, options_json, correct_index, explanation) VALUES
       (1, 101, '2+2?', '["3","4"]', 1, NULL), (2, 101, 'F=?', '["ma","mv"]', 0, 'Nyuton II')`,
    )
    await run(`INSERT INTO enrollments (user_id, course_id) VALUES (1, 10)`)
    current = asUser(1, 'Ali', 'Valiyev')
  })

  const dueNow = () => run(`UPDATE review_items SET due_day = '2000-01-01'`)

  it("xato javob takrorlash navbatiga tushadi va test topshirilgach beriladi", async () => {
    await req('/labs/101/test/start', {})
    const r = await json(await req('/labs/101/test', { answers: { 1: 1, 2: 1 } }))
    expect(r).toMatchObject({ passed: true, reviewQueued: 1 })

    // Ertaga beriladi: bugun hali navbatda yo'q
    expect(await json(await req('/review'))).toMatchObject({ due: 0, upcoming: 1 })

    await dueNow()
    const list = await json<{ due: number; items: { questionId: number; box: number }[] }>(await req('/review'))
    expect(list.due).toBe(1)
    expect(list.items[0]).toMatchObject({ questionId: 2, box: 1 })

    const ans = await json(await req('/review/2', { answer: 0 }))
    expect(ans).toMatchObject({ correct: true, correctIndex: 0, mastered: false, gained: 20 })
    const row = await db.prepare(`SELECT box, due_day FROM review_items WHERE user_id = 1 AND question_id = 2`).first<{ box: number; due_day: string }>()
    expect(row!.box).toBe(2)
    expect(row!.due_day > tashkentDay()).toBe(true)

    // Kunlik takrorlash mukofoti bir marta
    await dueNow()
    expect(await json(await req('/review/2', { answer: 1 }))).toMatchObject({ correct: false, gained: 0 })
    expect((await db.prepare(`SELECT box FROM review_items WHERE question_id = 2`).first<{ box: number }>())!.box).toBe(1)
  })

  it("test topshirilmagan laboratoriya savollari takrorlashda ko'rinmaydi (javobni ko'chirib bo'lmaydi)", async () => {
    await run(`UPDATE labs SET pass_percent = 100 WHERE id = 101`)
    await req('/labs/101/test/start', {})
    const r = await json(await req('/labs/101/test', { answers: { 1: 1, 2: 1 } }))
    expect(r).toMatchObject({ passed: false, reviewQueued: 1 })
    await dueNow()
    expect(await json(await req('/review'))).toMatchObject({ due: 0, items: [] })
    expect((await req('/review/2', { answer: 0 })).status).toBe(404)
  })

  it("5-qutida to'g'ri javob: savol o'zlashtirilgan va navbatdan chiqadi", async () => {
    await run(`INSERT INTO lab_progress (user_id, lab_id, test_passed_at) VALUES (1, 101, datetime('now'))`)
    await run(`INSERT INTO review_items (user_id, question_id, lab_id, box, due_day) VALUES (1, 2, 101, 5, '2000-01-01')`)
    expect(await json(await req('/review/2', { answer: 0 }))).toMatchObject({ correct: true, mastered: true, nextDay: null })
    expect(await db.prepare(`SELECT 1 FROM review_items WHERE question_id = 2`).first()).toBeNull()
  })

  it("haftalik reyting: shu hafta ballari, ism qisqartirilgan, bloklangan chiqmaydi", async () => {
    await run(`INSERT INTO users (id, telegram_id, first_name, role, is_blocked) VALUES (3, 1003, 'Blok', 'student', 1)`)
    await run(`INSERT INTO points_ledger (user_id, source, ref_id, points, created_at) VALUES (1, 'lab_test', 1, 40, datetime('now')), (2, 'lab_test', 1, 70, datetime('now')), (3, 'lab_test', 1, 999, datetime('now')), (1, 'lab_video', 5, 500, '2020-01-01 00:00:00')`)
    const week = await json<{ top: { name: string; xp: number; me: boolean }[]; me: { rank: number; xp: number } }>(await req('/leaderboard?period=week'))
    expect(week.top.map((r) => [r.name, r.xp, r.me])).toEqual([
      ['Laylo K.', 70, false],
      ['Ali V.', 40, true],
    ])
    expect(week.me).toMatchObject({ rank: 2, xp: 40 })
    const all = await json<{ top: { name: string }[]; me: { rank: number } }>(await req('/leaderboard?period=all'))
    expect(all.top[0].name).toBe('Ali V.')
    expect(all.me.rank).toBe(1)
  })

  it('kirmagan foydalanuvchi uchun 401', async () => {
    current = null
    expect((await req('/review')).status).toBe(401)
    expect((await req('/leaderboard')).status).toBe(401)
  })
})
