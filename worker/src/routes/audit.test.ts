import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv, SessionUser } from '../lib/session'
import { answersInOrder, cooldownMinutes, retryAt, shuffle } from '../lib/testGuard'
import { createTestD1 } from '../testing/d1'
import { courses } from './courses'
import { labs } from './labs'
import { admin } from './admin'
import { adminChat } from './adminChat'
import { adminContent } from './adminContent'
import { certificates } from './certificates'
import { chat } from './chat'
import { teach } from './teach'

const probe = await createTestD1()

/** Tekshiruv ro'yxatining 1–2-bosqichi: A1, A3, A2, A6, T1, S1, S5, S8 */
describe.skipIf(!probe)("Tekshiruv: ma'lumot yo'qolishi, to'lov va test ishonchliligi", () => {
  let db: D1Database
  let env: Env
  let current: SessionUser | null
  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      c.set('user', current)
      await next()
    })
    .route('/courses', courses)
    .route('/labs', labs)
    .route('/chat', chat)
    .route('/admin/chat', adminChat)
    .route('/admin', admin)
    .route('/admin', adminContent)
    .route('/teach', teach)
    .route('/certificates', certificates)
  const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext
  const call = async <T = Record<string, unknown>>(method: string, path: string, body?: unknown) => {
    // O'quvchi testni avval boshlaydi (vaqt shundan hisoblanadi), keyin javob yuboradi
    if (method === 'POST' && path.endsWith('/test')) await call('POST', `${path}/start`)
    const res = await app.request(path, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }, env, ctx)
    return { status: res.status, json: (await res.json()) as T }
  }
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const one = <T = Record<string, unknown>>(sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).first<T>()
  const as = (id: number, role: SessionUser['role']): SessionUser => ({ id, telegramId: 1000 + id, firstName: 'Sinov', lastName: null, username: null, role, locale: 'uz' })
  const STUDENT = as(1, 'student')
  const ADMIN = as(7, 'admin')
  const TEACHER = as(9, 'teacher')

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db } as unknown as Env
    await run(`INSERT INTO users (id, telegram_id, first_name, role) VALUES (1, 1001, 'Ali', 'student'), (2, 1002, 'Vali', 'student'), (7, 1007, 'Admin', 'admin'), (9, 1009, 'Ustoz', 'teacher')`)
    await run(
      `INSERT INTO courses (id, slug, title_uz, title_ru, description_uz, description_ru, is_published, teacher_id, price) VALUES
        (10, 'arzon', 'Arzon kurs', 'Дешёвый курс', 'Tavsif', 'Описание', 1, 9, 300000),
        (11, 'qimmat', 'Qimmat kurs', NULL, NULL, NULL, 1, 9, 2400000),
        (12, 'bepul', 'Bepul kurs', NULL, NULL, NULL, 1, 9, NULL)`,
    )
    await run(
      `INSERT INTO labs (id, course_id, title_uz, title_ru, summary_uz, summary_ru, is_published, sort_order, is_free_preview, presentation_url) VALUES
        (101, 10, 'Tanishuv', 'Знакомство', 'Qisqacha', 'Кратко', 1, 1, 1, 'https://slayd.example/1'),
        (102, 10, 'Ikkinchi', NULL, NULL, NULL, 1, 2, 0, NULL),
        (121, 12, 'Bepul dars', NULL, NULL, NULL, 1, 1, 1, NULL)`,
    )
    await run(
      `INSERT INTO lab_questions (id, lab_id, prompt_uz, prompt_ru, options_json, correct_index, sort_order) VALUES
        (501, 121, 'Birinchi savol', 'Первый вопрос', '["a","b","c","d"]', 2, 0),
        (502, 121, 'Ikkinchi savol', 'Второй вопрос', '["x","y","z"]', 0, 1)`,
    )
    current = ADMIN
  })

  describe("A1: tahrirlash yuborilmagan matnni o'chirmaydi", () => {
    it("kurs: ruscha tavsif yuborilmasa saqlanadi, bo'sh yuborilsa o'chadi", async () => {
      // Eski forma: ruscha tavsif maydoni yo'q
      expect((await call('PUT', '/admin/courses/10', { title_uz: 'Arzon kurs 2', title_ru: 'Дешёвый курс', description_uz: 'Yangi tavsif', category: 'it', is_published: true, teacher_id: 9, price: 300000 })).status).toBe(200)
      expect(await one(`SELECT title_uz, description_uz, description_ru FROM courses WHERE id = 10`)).toEqual({ title_uz: 'Arzon kurs 2', description_uz: 'Yangi tavsif', description_ru: 'Описание' })
      // Maydon ataylab bo'shatilsa, o'chadi
      await call('PUT', '/admin/courses/10', { title_uz: 'Arzon kurs 2', description_ru: '', is_published: true, teacher_id: 9, price: 300000 })
      expect(await one(`SELECT title_ru, description_uz, description_ru FROM courses WHERE id = 10`)).toEqual({ title_ru: 'Дешёвый курс', description_uz: 'Yangi tavsif', description_ru: null })
      expect((await call('PUT', '/admin/courses/999', { title_uz: 'Yo`q' })).status).toBe(404)
    })

    it("o'qituvchi kursini saqlasa ham ruscha matn qoladi", async () => {
      current = TEACHER
      expect((await call('PUT', '/teach/courses/10', { title_uz: 'Arzon kurs', description_uz: 'Tavsif', category: 'it' })).status).toBe(200)
      expect(await one(`SELECT title_ru, description_ru FROM courses WHERE id = 10`)).toEqual({ title_ru: 'Дешёвый курс', description_ru: 'Описание' })
    })

    it("dars: ruscha qisqacha mazmun va savollarning ruscha matni saqlanadi", async () => {
      await run(`UPDATE lab_questions SET lab_id = 101`)
      const body = {
        title_uz: 'Tanishuv',
        title_ru: 'Знакомство',
        summary_uz: 'Qisqacha',
        course_id: 10,
        presentation_url: 'https://slayd.example/1',
        is_published: true,
        sort_order: 1,
        // Eski forma savolni ruscha matnsiz yuboradi; ikkinchi savol o'zgartirilgan, uchinchisi yangi
        questions: [
          { prompt_uz: 'Birinchi savol', options: ['a', 'b', 'c', 'd'], correct_index: 2 },
          { prompt_uz: 'Ikkinchi savol', prompt_ru: 'Второй (новый)', options: ['x', 'y', 'z'], correct_index: 0 },
          { prompt_uz: 'Uchinchi savol', options: ['1', '2'], correct_index: 1 },
        ],
      }
      expect((await call('PUT', '/admin/labs/101', body)).status).toBe(200)
      expect(await one(`SELECT title_ru, summary_ru FROM labs WHERE id = 101`)).toEqual({ title_ru: 'Знакомство', summary_ru: 'Кратко' })
      const qs = (await db.prepare(`SELECT prompt_uz, prompt_ru FROM lab_questions WHERE lab_id = 101 ORDER BY sort_order`).all()).results
      expect(qs).toEqual([
        { prompt_uz: 'Birinchi savol', prompt_ru: 'Первый вопрос' },
        { prompt_uz: 'Ikkinchi savol', prompt_ru: 'Второй (новый)' },
        { prompt_uz: 'Uchinchi savol', prompt_ru: null },
      ])
    })

    it('attestatsiya fani: ruscha nom va tavsif saqlanadi', async () => {
      await run(`INSERT INTO attestation_subjects (id, slug, name_uz, name_ru, description_uz, description_ru, category) VALUES (905, 'sinov-fan', 'Fizika', 'Физика', 'Tavsif', 'Описание', 'aniq')`)
      expect((await call('PUT', '/admin/subjects/905', { name_uz: 'Fizika 2', description_uz: 'Yangi', category: 'aniq' })).status).toBe(200)
      expect(await one(`SELECT name_uz, name_ru, description_uz, description_ru FROM attestation_subjects WHERE id = 905`)).toEqual({ name_uz: 'Fizika 2', name_ru: 'Физика', description_uz: 'Yangi', description_ru: 'Описание' })
    })
  })

  describe("A3: yaroqsiz havola jimgina yo'qolmaydi", () => {
    it("http:// prezentatsiya havolasi xato qaytaradi va bazadagi qiymat o'zgarmaydi", async () => {
      const r = await call('PUT', '/admin/labs/101', { title_uz: 'Tanishuv', course_id: 10, presentation_url: 'http://slayd.example/1' })
      expect([r.status, r.json]).toEqual([400, { error: 'invalid_url', field: 'presentation_url' }])
      expect(await one(`SELECT presentation_url FROM labs WHERE id = 101`)).toEqual({ presentation_url: 'https://slayd.example/1' })
      const sim = await call('POST', '/admin/labs', { title_uz: 'Yangi', course_id: 10, simulation_url: 'javascript:alert(1)' })
      expect([sim.status, sim.json]).toEqual([400, { error: 'invalid_url', field: 'simulation_url' }])
      // https va bo'sh qiymat qabul qilinadi
      expect((await call('PUT', '/admin/labs/101', { title_uz: 'Tanishuv', course_id: 10, presentation_url: '' })).status).toBe(200)
      expect(await one(`SELECT presentation_url FROM labs WHERE id = 101`)).toEqual({ presentation_url: null })
    })

    it('kurs muqovasi va banner havolasi ham tekshiriladi', async () => {
      expect((await call('POST', '/admin/courses', { title_uz: 'Yangi', cover_url: 'http://rasm.example/a.png' })).json).toEqual({ error: 'invalid_url', field: 'cover_url' })
      expect((await call('PUT', '/admin/courses/10', { title_uz: 'Arzon kurs', cover_url: 'ftp://rasm.example/a.png' })).json).toEqual({ error: 'invalid_url', field: 'cover_url' })
      expect((await call('POST', '/admin/banners', { title_uz: 'Banner', link_url: 'http://sayt.example' })).json).toEqual({ error: 'invalid_url', field: 'link_url' })
      expect((await call('POST', '/admin/banners', { title_uz: 'Banner', link_url: '/kurslar', image_url: 'https://rasm.example/a.png' })).status).toBe(201)
    })
  })

  describe("A2 va A6: kirish aniq kursga ochiladi va jurnalga yoziladi", () => {
    it("chat: so'ralgan oxirgi kurs emas, admin tanlagan kurs ochiladi", async () => {
      // O'quvchi arzon kursga to'lagan, keyin qimmat kurs haqida so'ragan: suhbatda qimmat kurs qoladi
      current = STUDENT
      await call('POST', '/chat/operator', { courseId: 10 })
      await call('POST', '/chat/operator', { courseId: 11 })
      const thread = (await one<{ id: number; course_id: number }>(`SELECT id, course_id FROM chat_threads WHERE user_id = 1`))!
      expect(thread.course_id).toBe(11)

      current = ADMIN
      const r = await call('POST', `/admin/chat/threads/${thread.id}/grant`, { courseId: 10, method: 'card', note: 'Chek 0042' })
      expect(r.json).toEqual({ ok: true, granted: true })
      expect((await db.prepare(`SELECT course_id FROM enrollments WHERE user_id = 1`).all()).results).toEqual([{ course_id: 10 }])
      // Summa ko'rsatilmasa kurs narxi yoziladi
      expect(await one(`SELECT course_id, course_title, amount, method, note, granted_by, revoked_at FROM course_payments WHERE user_id = 1`)).toEqual({
        course_id: 10,
        course_title: 'Arzon kurs',
        amount: 300000,
        method: 'card',
        note: 'Chek 0042',
        granted_by: 7,
        revoked_at: null,
      })
      expect(await one(`SELECT body FROM chat_messages WHERE thread_id = ?1 ORDER BY id DESC LIMIT 1`, thread.id)).toEqual({ body: 'access_granted:Arzon kurs' })
      expect((await call('POST', `/admin/chat/threads/${thread.id}/grant`, { courseId: 999 })).status).toBe(404)
    })

    it("admin kartasi: kirishni ochadi, ro'yxatni ko'radi va yopadi", async () => {
      expect((await call('POST', '/admin/users/1/enroll', { courseId: 11, amount: 2000000, method: 'cash' })).json).toEqual({ ok: true, granted: true })
      // Qayta ochish ikkinchi jurnal yozuvini qo'shmaydi
      expect((await call('POST', '/admin/users/1/enroll', { courseId: 11 })).json).toEqual({ ok: true, granted: false })
      expect(await one(`SELECT COUNT(*) AS n FROM course_payments`)).toEqual({ n: 1 })

      type Access = { data: number[]; courses: { id: number; title: string; price: number }[]; history: { courseId: number; amount: number; method: string; grantedBy: string; revokedAt: string | null; revokeNote: string | null }[] }
      const list = await call<Access>('GET', '/admin/users/1/enrollments')
      expect(list.json.data).toEqual([11])
      expect(list.json.courses).toMatchObject([{ id: 11, title: 'Qimmat kurs', price: 2400000 }])
      expect(list.json.history).toMatchObject([{ courseId: 11, amount: 2000000, method: 'cash', grantedBy: 'Admin', revokedAt: null }])

      current = STUDENT
      await run(`INSERT INTO labs (id, course_id, title_uz, is_published, sort_order) VALUES (112, 11, 'Pullik dars', 1, 2)`)
      expect((await call('GET', '/labs/112')).status).toBe(200)

      // Pul qaytarildi: kirish yopiladi, jurnalda yozuv qoladi
      current = ADMIN
      expect((await call('DELETE', '/admin/users/1/enroll/11', { note: 'Pul qaytarildi' })).status).toBe(200)
      expect((await call('DELETE', '/admin/users/1/enroll/11', {})).status).toBe(404)
      const after = await call<Access>('GET', '/admin/users/1/enrollments')
      expect(after.json.courses).toEqual([])
      expect(after.json.history[0]).toMatchObject({ courseId: 11, revokeNote: 'Pul qaytarildi' })
      expect(after.json.history[0].revokedAt).toBeTruthy()
      current = STUDENT
      expect((await call('GET', '/labs/112')).status).toBe(402)

      // Faqat admin
      expect((await call('POST', '/admin/users/1/enroll', { courseId: 11 })).status).toBe(403)
    })
  })

  describe("T1: bepul tanishuv darsi tartib raqamiga bog'liq emas", () => {
    it("o'qituvchi tartibni almashtirsa ham pullik dars qulfligicha qoladi", async () => {
      current = TEACHER
      // Ikkinchi dars birinchi o'ringa o'tkaziladi va bepul deb belgilashga urinish
      expect((await call('PUT', '/teach/labs/102', { title_uz: 'Ikkinchi', course_id: 10, youtube: 'dQw4w9WgXcQ', sort_order: 0, is_published: true, is_free_preview: true })).status).toBe(200)
      expect(await one(`SELECT sort_order, is_free_preview FROM labs WHERE id = 102`)).toEqual({ sort_order: 0, is_free_preview: 0 })

      current = STUDENT
      expect((await call('GET', '/labs/102')).status).toBe(402)
      expect((await call('GET', '/labs/101')).status).toBe(200)
      const d = await call<{ labs: { id: number; locked: boolean; preview: boolean }[] }>('GET', '/courses/arzon')
      expect(d.json.labs.map((l) => [l.id, l.locked, l.preview])).toEqual([
        [102, true, false],
        [101, false, true],
      ])
    })

    it("belgini admin o'zgartiradi; kursning birinchi darsi o'zi tanishuv darsi bo'ladi", async () => {
      expect((await call('PUT', '/admin/labs/102', { title_uz: 'Ikkinchi', course_id: 10, youtube: 'dQw4w9WgXcQ', is_published: true, is_free_preview: true })).status).toBe(200)
      expect(await one(`SELECT is_free_preview FROM labs WHERE id = 102`)).toEqual({ is_free_preview: 1 })
      // Belgi yuborilmasa o'zgarmaydi
      await call('PUT', '/admin/labs/102', { title_uz: 'Ikkinchi', course_id: 10, youtube: 'dQw4w9WgXcQ', is_published: true })
      expect(await one(`SELECT is_free_preview FROM labs WHERE id = 102`)).toEqual({ is_free_preview: 1 })

      current = TEACHER
      const first = await call<{ data: { id: number } }>('POST', '/teach/labs', { title_uz: 'Qimmat: 1-dars', course_id: 11 })
      const second = await call<{ data: { id: number } }>('POST', '/teach/labs', { title_uz: 'Qimmat: 2-dars', course_id: 11, is_free_preview: true })
      expect(await one(`SELECT is_free_preview FROM labs WHERE id = ?1`, first.json.data.id)).toEqual({ is_free_preview: 1 })
      expect(await one(`SELECT is_free_preview FROM labs WHERE id = ?1`, second.json.data.id)).toEqual({ is_free_preview: 0 })
      // Tanishuv darsi boshqa kursga ko'chirilsa, belgi olinadi (o'sha kursda ikkinchi bepul dars paydo bo'lmasin)
      await call('PUT', `/teach/labs/${first.json.data.id}`, { title_uz: 'Qimmat: 1-dars', course_id: 10 })
      expect(await one(`SELECT course_id, is_free_preview FROM labs WHERE id = ?1`, first.json.data.id)).toEqual({ course_id: 10, is_free_preview: 0 })
    })
  })

  describe("S1: test javobini urinib topib bo'lmaydi", () => {
    type Result = { percent: number; passed: boolean; review: { id: number; ok: boolean; correct: number }[] | null; retryAt: string | null }
    const rewind = (minutes: number) => run(`UPDATE lab_progress SET test_failed_at = ?1 WHERE user_id = 1 AND lab_id = 121`, new Date(Date.now() - minutes * 60_000).toISOString())

    beforeEach(() => {
      current = STUDENT
    })

    it("yiqilganda faqat umumiy natija qaytadi va keyingi urinishgacha kutish kerak", async () => {
      const fail = await call<Result>('POST', '/labs/121/test', { answers: { 501: 2, 502: 1 } })
      expect(fail.json).toMatchObject({ percent: 50, passed: false, review: null })
      expect(Date.parse(fail.json.retryAt!)).toBeGreaterThan(Date.now())

      // Darhol qayta urinish rad etiladi va urinish hisoblanmaydi
      const again = await call<{ error: string; retryAt: string }>('POST', '/labs/121/test', { answers: { 501: 2, 502: 0 } })
      expect([again.status, again.json.error]).toEqual([429, 'test_cooldown'])
      expect(await one(`SELECT test_attempts, test_fail_streak, test_passed_at FROM lab_progress WHERE user_id = 1 AND lab_id = 121`)).toEqual({ test_attempts: 1, test_fail_streak: 1, test_passed_at: null })
      expect((await call<{ progress: { retryAt: string | null; attempts: number } }>('GET', '/labs/121')).json.progress).toMatchObject({ attempts: 1, retryAt: again.json.retryAt })

      // Kutish har xatodan keyin uzayadi: 1, 5, keyin 15 daqiqa
      await rewind(2)
      expect((await call<Result>('POST', '/labs/121/test', { answers: {} })).json.passed).toBe(false)
      await rewind(2)
      expect((await call('POST', '/labs/121/test', { answers: {} })).status).toBe(429)
      await rewind(6)
      expect((await call<Result>('POST', '/labs/121/test', { answers: {} })).status).toBe(200)
      await rewind(6)
      expect((await call('POST', '/labs/121/test', { answers: {} })).status).toBe(429)

      // Kutish tugagach to'g'ri javob qabul qilinadi; to'g'ri javoblar faqat shunda ko'rsatiladi
      await rewind(16)
      const pass = await call<Result>('POST', '/labs/121/test', { answers: { 502: 0, 501: 2 } })
      expect(pass.json).toMatchObject({ percent: 100, passed: true, retryAt: null })
      expect(pass.json.review).toEqual([
        { id: 501, ok: true, correct: 2, explanation: null },
        { id: 502, ok: true, correct: 0, explanation: null },
      ])
      // Topshirilgandan keyin qayta urinish cheklanmaydi
      expect((await call('POST', '/labs/121/test', { answers: {} })).status).toBe(200)
      expect((await call('POST', '/labs/121/test', { answers: {} })).status).toBe(200)
    })

    it("aralashtirilgan savollar savol id si va variantning asl indeksi bilan baholanadi", async () => {
      type Q = { id: number; options: string[]; optionIds: number[] }
      const original: Record<number, string[]> = { 501: ['a', 'b', 'c', 'd'], 502: ['x', 'y', 'z'] }
      const correctText: Record<number, string> = { 501: 'c', 502: 'x' }
      const seenOrders = new Set<string>()
      let answers: Record<number, number> = {}
      for (let i = 0; i < 30; i++) {
        const qs = (await call<{ questions: Q[] }>('GET', '/labs/121?shuffle=1')).json.questions
        seenOrders.add(qs.map((q) => `${q.id}:${q.optionIds.join('')}`).join('|'))
        for (const q of qs) {
          // optionIds ko'rsatilgan variantlarning asl indekslari
          expect([...q.optionIds].sort()).toEqual(original[q.id].map((_, k) => k))
          expect(q.options).toEqual(q.optionIds.map((k) => original[q.id][k]))
        }
        // O'quvchi matn bo'yicha to'g'ri variantni tanlaydi, mijoz uning asl indeksini yuboradi
        answers = Object.fromEntries(qs.map((q) => [q.id, q.optionIds[q.options.indexOf(correctText[q.id])]]))
      }
      expect(seenOrders.size).toBeGreaterThan(1)
      expect((await call<Result>('POST', '/labs/121/test', { answers })).json).toMatchObject({ percent: 100, passed: true })
      // Belgisiz so'rov avvalgi tartibni beradi (eski mijoz javobni tartib bo'yicha yuboradi)
      const plain = (await call<{ questions: Q[] }>('GET', '/labs/121')).json.questions
      expect(plain.map((q) => [q.id, q.optionIds])).toEqual([
        [501, [0, 1, 2, 3]],
        [502, [0, 1, 2]],
      ])
    })

    it('yordamchi funksiyalar', () => {
      expect([0, 1, 2, 3, 9].map(cooldownMinutes)).toEqual([0, 1, 5, 15, 15])
      const now = Date.parse('2026-12-23T10:00:00Z')
      expect(retryAt({ test_fail_streak: 2, test_failed_at: '2026-12-23T09:58:00.000Z' }, now)).toBe('2026-12-23T10:03:00.000Z')
      expect(retryAt({ test_fail_streak: 2, test_failed_at: '2026-12-23T09:50:00.000Z' }, now)).toBeNull()
      expect(retryAt({ test_fail_streak: 3, test_failed_at: '2026-12-23T09:59:00.000Z', test_passed_at: '2026-12-01' }, now)).toBeNull()
      expect(retryAt(null, now)).toBeNull()
      expect(answersInOrder([5, 6, 7], { 7: 1, 5: 0 })).toEqual([0, undefined, 1])
      expect(answersInOrder([5, 6], [1, 0])).toEqual([1, 0])
      expect(answersInOrder([5, 6], 'x')).toEqual([])
      expect(shuffle([1, 2, 3, 4], () => 0).sort()).toEqual([1, 2, 3, 4])
    })
  })

  describe("S5: saytdan olingan kurs yozilganlarga arxiv bo'lib qoladi", () => {
    type Detail = { state: string; access: boolean; labs: { id: number; draft: boolean }[] }

    it("yozilmagan o'quvchiga kurs ham, darsi ham yo'q; yozilganga ochiq", async () => {
      await run(`INSERT INTO enrollments (user_id, course_id) VALUES (1, 10)`)
      await run(`UPDATE courses SET is_published = 0 WHERE id = 10`)

      current = STUDENT
      const mine = await call<Detail>('GET', '/courses/arzon')
      expect([mine.status, mine.json.state, mine.json.access]).toEqual([200, 'archived', true])
      expect((await call('GET', '/labs/102')).status).toBe(200)

      current = as(2, 'student')
      expect((await call('GET', '/courses/arzon')).status).toBe(404)
      expect((await call('GET', '/labs/101')).status).toBe(404)
      current = null
      expect((await call('GET', '/courses/arzon')).status).toBe(404)
      // Arxivdagi kursga yangi yozilib bo'lmaydi
      current = as(2, 'student')
      expect((await call('POST', '/courses/10/enroll')).status).toBe(404)
    })

    it("arxivdagi kursni tugatgan yozilgan o'quvchi sertifikat oladi, yozilmagan olmaydi", async () => {
      await run(`INSERT INTO enrollments (user_id, course_id) VALUES (1, 12)`)
      await run(`INSERT INTO lab_progress (user_id, lab_id, best_score, test_passed_at, test_attempts) VALUES (1, 121, 100, datetime('now'), 1), (2, 121, 100, datetime('now'), 1)`)
      await run(`UPDATE courses SET is_published = 0 WHERE id = 12`)

      current = STUDENT
      const mine = await call<{ code: string }>('POST', '/certificates', { courseId: 12, fullName: 'Ali Valiyev' })
      expect(mine.status).toBe(201)
      expect(mine.json.code).toBeTruthy()

      current = as(2, 'student')
      expect((await call('POST', '/certificates', { courseId: 12, fullName: 'Vali Aliyev' })).status).toBe(404)
    })

    it("admin va kurs muallifi e'lon qilinmagan kursni qoralama darslari bilan ko'radi", async () => {
      await run(`UPDATE courses SET is_published = 0 WHERE id = 10`)
      await run(`UPDATE labs SET is_published = 0 WHERE id = 102`)
      for (const who of [ADMIN, TEACHER]) {
        current = who
        const d = await call<Detail>('GET', '/courses/arzon')
        expect([d.status, d.json.state]).toEqual([200, 'draft'])
        expect(d.json.labs.map((l) => [l.id, l.draft])).toEqual([
          [101, false],
          [102, true],
        ])
      }
      // Boshqa o'qituvchi ko'rmaydi
      await run(`INSERT INTO users (id, telegram_id, first_name, role) VALUES (8, 1008, 'Boshqa', 'teacher')`)
      current = as(8, 'teacher')
      expect((await call('GET', '/courses/arzon')).status).toBe(404)
      // E'lon qilingan kursda qoralama dars hech kimga ro'yxatda chiqmaydi
      await run(`UPDATE courses SET is_published = 1 WHERE id = 10`)
      current = ADMIN
      expect((await call<Detail>('GET', '/courses/arzon')).json.labs.map((l) => l.id)).toEqual([101])
    })
  })

  describe("S8: bepul kurs darsini ochgan o'quvchi kursga yoziladi", () => {
    const enrolled = async (userId: number) => (await db.prepare(`SELECT course_id FROM enrollments WHERE user_id = ?1 ORDER BY course_id`).bind(userId).all<{ course_id: number }>()).results.map((r) => r.course_id)

    it("bepul kursda yoziladi; pullik kursning tanishuv darsi yozmaydi", async () => {
      current = STUDENT
      expect((await call('GET', '/labs/121')).status).toBe(200)
      expect(await enrolled(1)).toEqual([12])
      expect((await call<{ enrolled: boolean }>('GET', '/courses/bepul')).json.enrolled).toBe(true)

      // Pullik kursning bepul tanishuv darsi kirishni ochib yubormaydi
      expect((await call('GET', '/labs/101')).status).toBe(200)
      expect(await enrolled(1)).toEqual([12])
      expect((await call('GET', '/labs/102')).status).toBe(402)
    })

    it("admin va kurs muallifi ko'rib chiqqanda o'quvchilar soniga qo'shilmaydi", async () => {
      current = ADMIN
      await call('GET', '/labs/121')
      current = TEACHER
      await call('GET', '/labs/121')
      expect(await one(`SELECT COUNT(*) AS n FROM enrollments`)).toEqual({ n: 0 })
    })
  })
})
