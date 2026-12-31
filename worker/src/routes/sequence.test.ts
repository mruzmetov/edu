import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv, SessionUser } from '../lib/session'
import { createTestD1 } from '../testing/d1'
import { adminContent } from './adminContent'
import { courses } from './courses'
import { labs } from './labs'

const probe = await createTestD1()

describe.skipIf(!probe)("Darslar ketma-ket ochiladi (o'tilmagan dars keyingisini qulflaydi)", () => {
  let db: D1Database
  let env: Env
  let current: SessionUser | null
  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      c.set('user', current)
      await next()
    })
    .route('/labs', labs)
    .route('/courses', courses)
    .route('/admin', adminContent)
  const call = async <T = Record<string, unknown>>(method: string, path: string, body?: unknown) => {
    // O'quvchi testni avval boshlaydi (vaqt shundan hisoblanadi), keyin javob yuboradi
    if (method === 'POST' && path.endsWith('/test')) await call('POST', `${path}/start`)
    const res = await app.request(path, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }, env)
    return { status: res.status, json: (await res.json()) as T }
  }
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const one = (sql: string) => db.prepare(sql).first()
  const as = (id: number, role: SessionUser['role']): SessionUser => ({ id, telegramId: 1000 + id, firstName: 'Ali', lastName: null, username: null, role, locale: 'uz' })
  const STUDENT = as(1, 'student')
  const openIds = async () => (await call<{ labs: { id: number; waiting: boolean }[] }>('GET', '/courses/kiber')).json.labs.filter((l) => !l.waiting).map((l) => l.id)
  const status = async (id: number) => (await call('GET', `/labs/${id}`)).status

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db } as unknown as Env
    await run(`INSERT INTO users (id, telegram_id, first_name, role) VALUES (1, 1001, 'Ali', 'student'), (7, 1007, 'Admin', 'admin'), (8, 1008, 'Boshqa', 'teacher'), (9, 1009, 'Ustoz', 'teacher')`)
    await run(`INSERT INTO courses (id, slug, title_uz, is_published, teacher_id) VALUES (10, 'kiber', 'Kiberxavfsizlik', 1, 9)`)
    // 1: test, 2: faqat video va slayd, 3: qoralama, 4: test; id tartibi sort_order tartibiga teng emas
    await run(
      `INSERT INTO labs (id, course_id, title_uz, title_ru, is_published, sort_order, youtube_id, presentation_url) VALUES
        (204, 10, 'Birinchi', 'Первый', 1, 1, 'abcdefghijk', NULL), (203, 10, 'Ikkinchi', NULL, 1, 2, 'abcdefghijk', 'https://slayd.example/2'),
        (202, 10, 'Qoralama', NULL, 0, 3, 'abcdefghijk', NULL), (201, 10, 'Toʻrtinchi', NULL, 1, 4, NULL, NULL)`,
    )
    await run(`INSERT INTO lab_questions (id, lab_id, prompt_uz, options_json, correct_index) VALUES (1, 204, 'S', '["a","b"]', 0), (2, 201, 'S', '["a","b"]', 0)`)
    current = STUDENT
  })

  it("boshida faqat birinchi dars ochiq; yopiq dars qaysi darsni o'tish kerakligini aytadi", async () => {
    expect(await openIds()).toEqual([204])
    expect(await status(204)).toBe(200)
    expect(await call('GET', '/labs/203?lang=ru')).toEqual({ status: 403, json: { error: 'lesson_locked', courseSlug: 'kiber', need: { id: 204, title: 'Первый' } } })
    expect((await call('GET', '/labs/201')).json).toMatchObject({ need: { id: 204 } })
  })

  it("yopiq darsda hech qanday amal o'tmaydi va iz qolmaydi", async () => {
    for (const [path, body] of [['complete', { part: 'video' }], ['test/start', {}], ['test', { answers: { 2: 0 } }], ['practice', {}]] as const) {
      expect([path, await call('POST', `/labs/201/${path}`, body)]).toEqual([path, { status: 403, json: { error: 'lesson_locked' } }])
    }
    expect(await status(201)).toBe(403)
    expect(await one(`SELECT (SELECT COUNT(*) FROM lab_progress) + (SELECT COUNT(*) FROM points_ledger) + (SELECT COUNT(*) FROM enrollments) AS n`)).toEqual({ n: 0 })
  })

  it('test yiqilsa keyingi dars yopiq qoladi, topshirilsa ochiladi; testsiz darsda barcha material kerak', async () => {
    await call('POST', '/labs/204/test', { answers: { 1: 1 } })
    expect(await openIds()).toEqual([204])
    await run(`UPDATE lab_progress SET test_failed_at = NULL, test_fail_streak = 0`)
    expect((await call('POST', '/labs/204/test', { answers: { 1: 0 } })).json).toMatchObject({ passed: true })
    expect(await openIds()).toEqual([204, 203])
    // 2-dars testsiz: faqat video yetmaydi, slayd ham kerak
    await run(`INSERT INTO lab_progress (user_id, lab_id, video_done_at) VALUES (1, 203, '2026-01-01')`)
    expect(await status(201)).toBe(403)
    await run(`UPDATE lab_progress SET slides_done_at = '2026-01-01' WHERE lab_id = 203`)
    // Qoralama dars (202) yo'lni to'smaydi
    expect(await openIds()).toEqual([204, 203, 201])
    expect(await status(201)).toBe(200)
  })

  it("o'tilgan dars ochiq qoladi, oldiga yangi dars qo'shilsa ham; o'tilmaganlari kutadi", async () => {
    await run(`INSERT INTO lab_progress (user_id, lab_id, test_passed_at) VALUES (1, 204, '2026-01-01')`)
    await run(`INSERT INTO labs (id, course_id, title_uz, is_published, sort_order, youtube_id) VALUES (210, 10, 'Kirish', 1, 0, 'abcdefghijk')`)
    expect(await openIds()).toEqual([210, 204])
    expect([await status(204), await status(203)]).toEqual([200, 403])
  })

  it("admin va kurs muallifiga hammasi ochiq, boshqa o'qituvchi va mehmonga ketma-ket", async () => {
    for (const [user, ids, staff] of [[as(7, 'admin'), 3, true], [as(9, 'teacher'), 3, true], [as(8, 'teacher'), 1, false], [null, 1, false]] as const) {
      current = user
      expect(await openIds()).toHaveLength(ids)
      expect((await call('GET', '/courses/kiber')).json.staff).toBe(staff)
    }
    current = as(9, 'teacher')
    expect(await status(201)).toBe(200)
    current = as(8, 'teacher')
    expect(await status(201)).toBe(403)
  })

  it('pullik kursning bepul tanishuv darsi navbatdan tashqari ochiq', async () => {
    await run(`UPDATE courses SET price = 100000`)
    await run(`UPDATE labs SET is_free_preview = 1 WHERE id = 203`)
    expect([await status(204), await status(203), await status(201)]).toEqual([402, 200, 402])
    await run(`INSERT INTO enrollments (user_id, course_id) VALUES (1, 10)`)
    expect([await status(204), await status(203), await status(201)]).toEqual([200, 200, 403])
    expect(await openIds()).toEqual([204, 203])
  })

  it("admin: darsni tasdiqlash qoralama kursni ochmaydi (ro'yxatda belgisi bor), kursni tasdiqlash ochadi", async () => {
    await run(`UPDATE courses SET is_published = 0, review_status = 'draft'`)
    current = as(7, 'admin')
    expect((await call('POST', '/admin/labs/202/review', { action: 'approve' })).status).toBe(200)
    const rows = (await call<{ data: { id: number; is_published: number; course_published: number }[] }>('GET', '/admin/labs')).json.data
    expect(rows.find((r) => r.id === 202)).toMatchObject({ is_published: 1, course_published: 0 })
    current = STUDENT
    expect((await call<{ data: unknown[] }>('GET', '/courses')).json.data).toEqual([])
    current = as(7, 'admin')
    expect((await call('POST', '/admin/courses/10/review', { action: 'approve' })).status).toBe(200)
    current = STUDENT
    expect((await call<{ data: unknown[] }>('GET', '/courses')).json.data).toHaveLength(1)
  })
})
