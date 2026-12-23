import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv, SessionUser } from '../lib/session'
import { createTestD1 } from '../testing/d1'
import { teach } from './teach'
import { labs } from './labs'
import { adminContent } from './adminContent'

const probe = await createTestD1()

describe.skipIf(!probe)("O'qituvchi studiyasi", () => {
  let db: D1Database
  let env: Env
  let current: SessionUser | null
  // Sessiya o'rniga: so'rovga joriy foydalanuvchini qo'yadigan o'ram
  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      c.set('user', current)
      await next()
    })
    .route('/teach', teach)
    .route('/labs', labs)
    .route('/admin', adminContent)

  const call = (method: string, path: string, body?: unknown) =>
    app.request(path, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }, env)
  const json = async <T = Record<string, unknown>>(res: Response) => (await res.json()) as T
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const one = <T = Record<string, unknown>>(sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).first<T>()
  const as = (id: number, role: SessionUser['role']): SessionUser => ({ id, telegramId: 1000 + id, firstName: 'Sinov', lastName: null, username: null, role, locale: 'uz' })

  const TEACHER = 9
  const OTHER = 8
  const lab = (extra: Record<string, unknown> = {}) => ({ title_uz: 'Birinchi dars', course_id: 10, youtube: 'dQw4w9WgXcQ', is_published: true, ...extra })
  const question = { prompt_uz: 'Savol', options: ['a', 'b'], correct_index: 0 }

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db } as unknown as Env
    await run(
      `INSERT INTO users (id, telegram_id, first_name, role) VALUES (1, 1001, 'Ali', 'student'), (7, 1007, 'Admin', 'admin'), (8, 1008, 'Boshqa', 'teacher'), (9, 1009, 'Zinnura', 'teacher')`,
    )
    // 10: o'qituvchining tasdiqlangan kursi, 11: uning qoralamasi, 20: boshqa o'qituvchiniki
    await run(
      `INSERT INTO courses (id, slug, title_uz, is_published, teacher_id) VALUES (10, 'python', 'Python', 1, 9), (11, 'qoralama', 'Qoralama', 0, 9), (20, 'begona', 'Begona', 1, 8)`,
    )
    await run(`INSERT INTO labs (id, course_id, title_uz, is_published) VALUES (101, 10, 'Ochiq dars', 1), (111, 11, 'Qoralama kurs darsi', 1), (201, 20, 'Begona dars', 1)`)
    current = as(TEACHER, 'teacher')
  })

  describe('ruxsat', () => {
    it("kirmagan foydalanuvchi va o'quvchi studiyaga kira olmaydi", async () => {
      current = null
      expect((await call('GET', '/teach/courses')).status).toBe(401)
      current = as(1, 'student')
      expect((await call('GET', '/teach/courses')).status).toBe(403)
      expect((await call('POST', '/teach/courses', { title_uz: 'X' })).status).toBe(403)
      expect((await call('POST', '/teach/labs', lab())).status).toBe(403)
    })

    it("o'qituvchi admin yo'llariga hamon kira olmaydi", async () => {
      expect((await call('GET', '/admin/courses')).status).toBe(403)
      expect((await call('POST', '/admin/courses', { title_uz: 'X', is_published: true })).status).toBe(403)
    })
  })

  describe('kurslar', () => {
    it("ro'yxatda faqat o'z kurslari", async () => {
      const r = await json<{ data: { id: number }[] }>(await call('GET', '/teach/courses'))
      expect(r.data.map((c) => c.id).sort()).toEqual([10, 11])
    })

    it("yangi kurs qoralama bo'lib, o'ziga biriktirilib yaratiladi (so'rovda boshqacha yozilsa ham)", async () => {
      // Xavfsiz bo'lmagan havola jimgina tashlab yuborilmaydi: xato qaytadi va kurs yaratilmaydi
      const bad = await call('POST', '/teach/courses', { title_uz: 'Yangi kurs', cover_url: 'http://xavfli.example/a.png' })
      expect([bad.status, await json(bad)]).toEqual([400, { error: 'invalid_url', field: 'cover_url' }])
      expect(await one(`SELECT COUNT(*) AS n FROM courses WHERE title_uz = 'Yangi kurs'`)).toEqual({ n: 0 })

      const res = await call('POST', '/teach/courses', { title_uz: 'Yangi kurs', is_published: true, teacher_id: OTHER })
      expect(res.status).toBe(201)
      const { data } = await json<{ data: { id: number; slug: string } }>(res)
      expect(data.slug).toBe('yangi-kurs')
      const row = await one(`SELECT is_published, teacher_id, cover_url FROM courses WHERE id = ?1`, data.id)
      expect(row).toEqual({ is_published: 0, teacher_id: TEACHER, cover_url: null })
    })

    it('nomsiz kurs va band manzil rad etiladi', async () => {
      expect((await call('POST', '/teach/courses', { title_uz: '  ' })).status).toBe(400)
      const dup = await call('POST', '/teach/courses', { title_uz: 'Python' })
      expect(dup.status).toBe(409)
      expect(await json(dup)).toEqual({ error: 'slug_taken' })
    })

    it("tahrirlash e'lon holati va o'qituvchini o'zgartirmaydi", async () => {
      const res = await call('PUT', '/teach/courses/11', { title_uz: 'Yangilangan', is_published: true, teacher_id: OTHER })
      expect(res.status).toBe(200)
      expect(await one(`SELECT title_uz, is_published, teacher_id FROM courses WHERE id = 11`)).toEqual({ title_uz: 'Yangilangan', is_published: 0, teacher_id: TEACHER })
      // tasdiqlangan kurs tahrirdan keyin ham e'lon qilingan bo'lib qoladi
      await call('PUT', '/teach/courses/10', { title_uz: 'Python 2', is_published: false })
      expect(await one(`SELECT is_published FROM courses WHERE id = 10`)).toEqual({ is_published: 1 })
    })

    it("birovning kursini tahrirlab ham, o'chirib ham bo'lmaydi", async () => {
      expect((await call('PUT', '/teach/courses/20', { title_uz: 'Buzildi' })).status).toBe(404)
      expect((await call('DELETE', '/teach/courses/20')).status).toBe(404)
      expect(await one(`SELECT title_uz FROM courses WHERE id = 20`)).toEqual({ title_uz: 'Begona' })
    })

    it("qoralama o'chiriladi; e'lon qilingan yoki o'quvchisi bor kurs o'chirilmaydi", async () => {
      const pub = await call('DELETE', '/teach/courses/10')
      expect(pub.status).toBe(409)
      expect(await json(pub)).toEqual({ error: 'course_published' })

      await run(`INSERT INTO enrollments (user_id, course_id) VALUES (1, 11)`)
      const busy = await call('DELETE', '/teach/courses/11')
      expect(busy.status).toBe(409)
      expect(await json(busy)).toEqual({ error: 'has_students' })

      await run(`DELETE FROM enrollments`)
      expect((await call('DELETE', '/teach/courses/11')).status).toBe(200)
      expect(await one(`SELECT 1 AS x FROM courses WHERE id = 11`)).toBeNull()
    })
  })

  describe('darslar', () => {
    it("ro'yxatda faqat o'z kurslarining darslari", async () => {
      const r = await json<{ data: { id: number }[] }>(await call('GET', '/teach/labs'))
      expect(r.data.map((l) => l.id).sort()).toEqual([101, 111])
      expect((await call('GET', '/teach/labs/201')).status).toBe(404)
      expect((await call('GET', '/teach/labs/101')).status).toBe(200)
    })

    it("o'z kursiga dars va test savollari qo'shadi", async () => {
      const res = await call('POST', '/teach/labs', lab({ questions: [question, { ...question, prompt_uz: 'Ikkinchi' }] }))
      expect(res.status).toBe(201)
      const { data } = await json<{ data: { id: number } }>(res)
      expect(await one(`SELECT course_id, youtube_id, created_by, pass_percent FROM labs WHERE id = ?1`, data.id)).toEqual({
        course_id: 10,
        youtube_id: 'dQw4w9WgXcQ',
        created_by: TEACHER,
        pass_percent: 70,
      })
      expect(await one(`SELECT COUNT(*) AS n FROM lab_questions WHERE lab_id = ?1`, data.id)).toEqual({ n: 2 })
    })

    it("kurssiz yoki birovning kursiga dars qo'sha olmaydi", async () => {
      const none = await call('POST', '/teach/labs', lab({ course_id: null }))
      expect(none.status).toBe(400)
      expect(await json(none)).toEqual({ error: 'course_required' })
      expect((await call('POST', '/teach/labs', lab({ course_id: 20 }))).status).toBe(403)
      expect((await call('POST', '/teach/labs', lab({ course_id: 999 }))).status).toBe(403)
    })

    it("birovning darsini tahrirlab, o'z kursiga ko'chirib ololmaydi", async () => {
      expect((await call('PUT', '/teach/labs/201', lab({ title_uz: 'Tortib olindi' }))).status).toBe(404)
      expect(await one(`SELECT course_id, title_uz FROM labs WHERE id = 201`)).toEqual({ course_id: 20, title_uz: 'Begona dars' })
      // o'z darsini birovning kursiga ham o'tkaza olmaydi
      expect((await call('PUT', '/teach/labs/101', lab({ course_id: 20 }))).status).toBe(403)
    })

    it('attestatsiya faniga biriktira olmaydi', async () => {
      // fanlar migratsiyada oldindan to'ldirilgan: mavjud birini olamiz
      const subject = await one<{ id: number }>(`SELECT id FROM attestation_subjects LIMIT 1`)
      expect(subject).not.toBeNull()
      const { data } = await json<{ data: { id: number } }>(await call('POST', '/teach/labs', lab({ subject_id: subject!.id })))
      expect(await one(`SELECT subject_id FROM labs WHERE id = ?1`, data.id)).toEqual({ subject_id: null })
    })

    it("noto'g'ri video va savollar admin qoidalari bilan rad etiladi", async () => {
      expect(await json(await call('POST', '/teach/labs', lab({ youtube: 'https://vimeo.com/1' })))).toEqual({ error: 'invalid_youtube' })
      expect(await json(await call('POST', '/teach/labs', lab({ questions: [{ prompt_uz: 'S', options: ['a'], correct_index: 0 }] })))).toEqual({ error: 'question_options_invalid' })
    })

    it("natijasi yo'q darsni o'chiradi, o'quvchi natijasi bor darsni o'chira olmaydi", async () => {
      await run(`INSERT INTO lab_progress (user_id, lab_id, test_attempts) VALUES (1, 101, 1)`)
      const busy = await call('DELETE', '/teach/labs/101')
      expect(busy.status).toBe(409)
      expect(await json(busy)).toEqual({ error: 'has_progress' })
      expect((await call('DELETE', '/teach/labs/111')).status).toBe(200)
      expect((await call('DELETE', '/teach/labs/201')).status).toBe(404)
      expect(await one(`SELECT COUNT(*) AS n FROM labs`)).toEqual({ n: 2 })
    })
  })

  describe("darsning o'quvchiga ko'rinishi", () => {
    it("tasdiqlanmagan kursning darsi e'lon qilingan bo'lsa ham o'quvchiga ochilmaydi", async () => {
      current = as(1, 'student')
      expect((await call('GET', '/labs/101')).status).toBe(200)
      expect((await call('GET', '/labs/111')).status).toBe(404)
      expect((await call('POST', '/labs/111/complete', { part: 'video' })).status).toBe(404)
      expect((await call('POST', '/labs/111/test', { answers: [] })).status).toBe(404)
    })

    it("o'qituvchi o'z qoralamasini oldindan ko'radi, birovnikini emas", async () => {
      await run(`INSERT INTO courses (id, slug, title_uz, is_published, teacher_id) VALUES (21, 'begona-q', 'Begona qoralama', 0, 8)`)
      await run(`INSERT INTO labs (id, course_id, title_uz, is_published) VALUES (211, 21, 'Begona qoralama dars', 0)`)
      expect((await call('GET', '/labs/111')).status).toBe(200)
      expect((await call('GET', '/labs/211')).status).toBe(404)
      current = as(7, 'admin')
      expect((await call('GET', '/labs/211')).status).toBe(200)
    })

    it("admin kursni tasdiqlagach dars o'quvchiga ochiladi", async () => {
      current = as(7, 'admin')
      expect((await call('PUT', '/admin/courses/11', { title_uz: 'Qoralama', is_published: true, teacher_id: TEACHER })).status).toBe(200)
      current = as(1, 'student')
      expect((await call('GET', '/labs/111')).status).toBe(200)
    })

    it("kurssiz (attestatsiya) darsi o'z belgisiga qaraydi; hech narsaga biriktirilmagan dars ochilmaydi", async () => {
      await run(
        `INSERT INTO labs (id, course_id, subject_id, title_uz, is_published)
         SELECT 301, NULL, id, 'Fan darsi', 1 FROM attestation_subjects WHERE is_active = 1 LIMIT 1`,
      )
      await run(`INSERT INTO labs (id, course_id, title_uz, is_published) VALUES (302, NULL, 'Yashirin', 0), (303, NULL, 'Egasiz', 1)`)
      current = as(1, 'student')
      expect((await call('GET', '/labs/301')).status).toBe(200)
      expect((await call('GET', '/labs/302')).status).toBe(404)
      // Kursga ham, fanga ham biriktirilmagan dars e'lon qilingan bo'lsa ham havola orqali ochilmaydi
      expect((await call('GET', '/labs/303')).status).toBe(404)
      // Fan o'chirib qo'yilsa, darsi ham yopiladi
      await run(`UPDATE attestation_subjects SET is_active = 0 WHERE id = (SELECT subject_id FROM labs WHERE id = 301)`)
      expect((await call('GET', '/labs/301')).status).toBe(404)
    })
  })
})
