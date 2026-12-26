import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv, SessionUser } from '../lib/session'
import { CODE_PATTERN } from '../lib/certificates'
import { createTestD1 } from '../testing/d1'
import { certificates } from './certificates'

const probe = await createTestD1()

describe.skipIf(!probe)('Sertifikatlar', () => {
  let db: D1Database
  let env: Env
  let current: SessionUser | null
  // Sessiya o'rniga: so'rovga joriy foydalanuvchini qo'yadigan o'ram
  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      c.set('user', current)
      await next()
    })
    .route('/', certificates)

  const get = (path: string) => app.request(path, {}, env)
  const post = (body: unknown) => app.request('/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, env)
  const json = async <T = Record<string, unknown>>(res: Response) => (await res.json()) as T
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const asUser = (id: number, firstName = 'Ali', lastName: string | null = 'Valiyev'): SessionUser => ({ id, telegramId: 1000 + id, firstName, lastName, username: null, role: 'student', locale: 'uz' })

  /** Laboratoriya qo'shadi: questions=0 bo'lsa testi yo'q */
  const addLab = async (id: number, courseId: number, opts: { published?: number; questions?: number } = {}) => {
    await run(`INSERT INTO labs (id, course_id, title_uz, is_published) VALUES (?1, ?2, ?3, ?4)`, id, courseId, `Lab ${id}`, opts.published ?? 1)
    for (let i = 0; i < (opts.questions ?? 1); i++) {
      await run(`INSERT INTO lab_questions (lab_id, prompt_uz, options_json, correct_index) VALUES (?1, 'Savol', '["a","b"]', 0)`, id)
    }
  }
  const pass = (userId: number, labId: number, score = 90) =>
    run(`INSERT INTO lab_progress (user_id, lab_id, best_score, test_passed_at, test_attempts) VALUES (?1, ?2, ?3, datetime('now'), 1)`, userId, labId, score)

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db } as unknown as Env
    await run(`INSERT INTO users (id, telegram_id, first_name, last_name, role) VALUES (1, 1001, 'Ali', 'Valiyev', 'student'), (2, 1002, 'Vali', NULL, 'student'), (9, 1009, 'Zinnura', 'Ustoz', 'teacher')`)
    await run(`INSERT INTO courses (id, slug, title_uz, title_ru, is_published, teacher_id) VALUES (10, 'python', 'Python asoslari', 'Основы Python', 1, 9)`)
    await addLab(101, 10)
    await addLab(102, 10)
    current = asUser(1)
  })

  it("kirmagan foydalanuvchi sertifikat ololmaydi va ro'yxatni ko'rmaydi", async () => {
    current = null
    expect((await get('/mine')).status).toBe(401)
    expect((await get('/course/10')).status).toBe(401)
    expect((await post({ courseId: 10, fullName: 'Ali Valiyev' })).status).toBe(401)
  })

  it("holat: testlar soni, topshirilgani va tavsiya etilgan ism", async () => {
    await pass(1, 101)
    const s = await json(await get('/course/10'))
    expect(s).toMatchObject({ total: 2, done: 1, eligible: false, certificate: null, suggestedName: 'Ali Valiyev' })
  })

  it("barcha testlar topshirilmagan bo'lsa sertifikat berilmaydi", async () => {
    await pass(1, 101)
    const res = await post({ courseId: 10, fullName: 'Ali Valiyev' })
    expect(res.status).toBe(409)
    expect(await json(res)).toMatchObject({ error: 'not_eligible', total: 2, done: 1 })
    expect((await db.prepare(`SELECT COUNT(*) AS n FROM certificates`).first<{ n: number }>())!.n).toBe(0)
  })

  it("boshqa o'quvchining natijasi hisobga olinmaydi", async () => {
    await pass(2, 101)
    await pass(2, 102)
    expect((await post({ courseId: 10, fullName: 'Ali Valiyev' })).status).toBe(409)
  })

  it("barcha testlar topshirilgach sertifikat beriladi: kod, ism va kurs nomi saqlanadi", async () => {
    await pass(1, 101, 80)
    await pass(1, 102, 100)
    const res = await post({ courseId: 10, fullName: '  Valiyev   Ali  ' })
    expect(res.status).toBe(201)
    const { code } = await json<{ code: string }>(res)
    expect(code).toMatch(CODE_PATTERN)
    const row = await db.prepare(`SELECT * FROM certificates WHERE code = ?1`).bind(code).first<Record<string, unknown>>()
    expect(row).toMatchObject({ user_id: 1, course_id: 10, full_name: 'Valiyev Ali', course_title_uz: 'Python asoslari', course_title_ru: 'Основы Python', teacher_name: 'Zinnura Ustoz', labs_count: 2, avg_score: 90 })
    expect(await json(await get('/course/10'))).toMatchObject({ eligible: true, certificate: { code } })
  })

  it("qayta so'ralganda o'sha sertifikat qaytadi, ism o'zgarmaydi", async () => {
    await pass(1, 101)
    await pass(1, 102)
    const first = await json<{ code: string }>(await post({ courseId: 10, fullName: 'Ali Valiyev' }))
    const again = await post({ courseId: 10, fullName: 'Boshqa Ism' })
    expect(again.status).toBe(200)
    expect(await json(again)).toMatchObject({ code: first.code, created: false })
    const rows = await db.prepare(`SELECT full_name FROM certificates WHERE user_id = 1`).all<{ full_name: string }>()
    expect(rows.results).toEqual([{ full_name: 'Ali Valiyev' }])
  })

  it("yaroqsiz ism rad etiladi", async () => {
    await pass(1, 101)
    await pass(1, 102)
    for (const fullName of ['', 'A', '🔥🔥🔥', 'Ali <script>', 'x'.repeat(81), null]) {
      const res = await post({ courseId: 10, fullName })
      expect(res.status).toBe(400)
      expect(await json(res)).toMatchObject({ error: 'invalid_name' })
    }
  })

  it("testi yo'q yoki e'lon qilinmagan laboratoriya to'siq bo'lmaydi", async () => {
    await addLab(103, 10, { questions: 0 })
    await addLab(104, 10, { published: 0 })
    await pass(1, 101)
    await pass(1, 102)
    expect(await json(await get('/course/10'))).toMatchObject({ total: 2, done: 2, eligible: true })
    expect((await post({ courseId: 10, fullName: 'Ali Valiyev' })).status).toBe(201)
  })

  it("testli laboratoriyasi yo'q yoki e'lon qilinmagan kursga sertifikat berilmaydi", async () => {
    await run(`INSERT INTO courses (id, slug, title_uz, is_published) VALUES (20, 'bosh', 'Bo''sh kurs', 1), (30, 'yopiq', 'Yopiq kurs', 0)`)
    await addLab(201, 20, { questions: 0 })
    await addLab(301, 30)
    await pass(1, 301)
    expect(await json(await get('/course/20'))).toMatchObject({ total: 0, eligible: false })
    expect((await post({ courseId: 20, fullName: 'Ali Valiyev' })).status).toBe(409)
    expect((await post({ courseId: 30, fullName: 'Ali Valiyev' })).status).toBe(404)
    expect((await post({ courseId: 999, fullName: 'Ali Valiyev' })).status).toBe(404)
  })

  it("ommaviy tekshirish kirishsiz ishlaydi va shaxsiy ma'lumotni oshkor qilmaydi", async () => {
    await pass(1, 101)
    await pass(1, 102)
    const { code } = await json<{ code: string }>(await post({ courseId: 10, fullName: 'Ali Valiyev' }))
    current = null
    const res = await get(`/${code.toLowerCase()}?lang=ru`)
    expect(res.status).toBe(200)
    const body = await json(res)
    expect(body).toMatchObject({ code, valid: true, fullName: 'Ali Valiyev', courseTitle: 'Основы Python', courseSlug: 'python', teacherName: 'Zinnura Ustoz', labsCount: 2, avgScore: 90 })
    expect(Object.keys(body).sort()).toEqual(['avgScore', 'code', 'courseSlug', 'courseTitle', 'fullName', 'issuedAt', 'labsCount', 'teacherName', 'valid'])
  })

  it("noma'lum yoki noto'g'ri kod: topilmadi", async () => {
    expect((await get('/ZE-AAAAA-BBBBB')).status).toBe(404)
    expect((await get('/not-a-code')).status).toBe(404)
  })

  it("bekor qilingan sertifikat haqiqiy emas deb ko'rsatiladi", async () => {
    await pass(1, 101)
    await pass(1, 102)
    const { code } = await json<{ code: string }>(await post({ courseId: 10, fullName: 'Ali Valiyev' }))
    await run(`UPDATE certificates SET revoked_at = datetime('now') WHERE code = ?1`, code)
    expect(await json(await get(`/${code}`))).toMatchObject({ valid: false })
    expect(await json(await get('/mine'))).toMatchObject({ data: [{ code, revoked: true }] })
  })

  it("kurs o'chirilsa ham sertifikat saqlanadi", async () => {
    await pass(1, 101)
    await pass(1, 102)
    const { code } = await json<{ code: string }>(await post({ courseId: 10, fullName: 'Ali Valiyev' }))
    await db.exec(`PRAGMA foreign_keys = ON`)
    await run(`DELETE FROM courses WHERE id = 10`)
    expect(await json(await get(`/${code}`))).toMatchObject({ valid: true, courseTitle: 'Python asoslari', courseSlug: null })
  })

  it("mening sertifikatlarim faqat o'zimnikini ko'rsatadi", async () => {
    await pass(1, 101)
    await pass(1, 102)
    await pass(2, 101)
    await pass(2, 102)
    await post({ courseId: 10, fullName: 'Ali Valiyev' })
    current = asUser(2, 'Vali', null)
    expect(await json(await get('/mine'))).toEqual({ data: [] })
    await post({ courseId: 10, fullName: 'Vali Aliyev' })
    const mine = await json<{ data: { courseTitle: string }[] }>(await get('/mine'))
    expect(mine.data).toHaveLength(1)
    expect(mine.data[0].courseTitle).toBe('Python asoslari')
    expect((await db.prepare(`SELECT COUNT(*) AS n FROM certificates`).first<{ n: number }>())!.n).toBe(2)
  })
})
