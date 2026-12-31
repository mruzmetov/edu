import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv, SessionUser } from '../lib/session'
import { createTestD1 } from '../testing/d1'
import { loadNotifications } from '../lib/notifications'
import { caseVariants } from '../lib/review'
import { teach } from './teach'
import { labs } from './labs'
import { courses } from './courses'
import { admin } from './admin'
import { adminContent } from './adminContent'
import { announcements } from './announcements'
import { banners } from './banners'
import { certificates } from './certificates'

const probe = await createTestD1()

describe.skipIf(!probe)('Tekshiruv ro‘yxati, 4-bosqich: boshqaruv', () => {
  let db: D1Database
  let env: Env
  let current: SessionUser | null
  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      c.set('user', current)
      await next()
    })
    .route('/teach', teach)
    .route('/labs', labs)
    .route('/courses', courses)
    .route('/certificates', certificates)
    .route('/banners', banners)
    .route('/admin/announcements', announcements)
    .route('/admin', admin)
    .route('/admin', adminContent)

  const call = async <T = Record<string, unknown>>(method: string, path: string, body?: unknown) => {
    // O'quvchi testni avval boshlaydi (vaqt shundan hisoblanadi), keyin javob yuboradi
    if (method === 'POST' && path.endsWith('/test')) await call('POST', `${path}/start`)
    const res = await app.request(path, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }, env)
    return { status: res.status, json: (await res.json()) as T }
  }
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const one = <T = Record<string, unknown>>(sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).first<T>()
  const as = (id: number, role: SessionUser['role'], locale: 'uz' | 'ru' = 'uz'): SessionUser => ({ id, telegramId: 1000 + id, firstName: 'Sinov', lastName: null, username: null, role, locale })

  const STUDENT = as(1, 'student')
  const ADMIN = as(7, 'admin')
  const TEACHER = as(9, 'teacher')
  const VIDEO = 'dQw4w9WgXcQ'
  const question = { prompt_uz: 'Savol', options: ['a', 'b'], correct_index: 0 }

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db } as unknown as Env
    await run(
      `INSERT INTO users (id, telegram_id, first_name, last_name, username, role) VALUES
         (1, 1001, 'Ali', 'Valiyev', 'ali_v', 'student'), (2, 555000111, 'Лола', 'Каримова', NULL, 'student'),
         (7, 1007, 'Admin', NULL, NULL, 'admin'), (8, 1008, 'Boshqa', NULL, NULL, 'teacher'), (9, 1009, 'Zinnura', 'Ustoz', NULL, 'teacher')`,
    )
    // 10: e'lon qilingan kurs, 11: o'qituvchining qoralamasi
    await run(`INSERT INTO courses (id, slug, title_uz, is_published, review_status, teacher_id) VALUES (10, 'python', 'Python', 1, 'approved', 9), (11, 'excel', 'Excel', 0, 'draft', 9)`)
    await run(`INSERT INTO labs (id, course_id, title_uz, youtube_id, is_published, approved_at) VALUES (101, 10, 'Ochiq dars', ?1, 1, '2026-01-01 00:00:00')`, VIDEO)
    current = TEACHER
  })

  describe("T2: e'lon qilingan kursga qo'shilgan dars tasdiqdan o'tadi", () => {
    it("o'qituvchi qo'shgan dars tekshiruvga tushadi va o'quvchiga ko'rinmaydi; admin tasdiqlagach ochiladi", async () => {
      const made = await call<{ data: { id: number; pending: boolean } }>('POST', '/teach/labs', { title_uz: 'Yangi dars', course_id: 10, youtube: VIDEO, is_published: true })
      expect([made.status, made.json.data.pending]).toEqual([201, true])
      const id = made.json.data.id
      expect(await one(`SELECT is_published, review_status, approved_at FROM labs WHERE id = ?1`, id)).toEqual({ is_published: 0, review_status: 'review', approved_at: null })

      current = STUDENT
      expect((await call('GET', `/labs/${id}`)).status).toBe(404)
      expect((await call<{ labs: { id: number }[] }>('GET', '/courses/python')).json.labs.map((l) => l.id)).toEqual([101])

      // Admin bildirishnomasi va navbat
      const items = (await loadNotifications(db, ADMIN, 'uz')).items
      expect(items.find((i) => i.kind === 'labs_pending')).toMatchObject({ count: 1, title: 'Yangi dars', course: 'Python', href: '/admin/laboratoriyalar' })

      current = ADMIN
      expect((await call('POST', `/admin/labs/${id}/review`, { action: 'approve' })).status).toBe(200)
      const row = await one<{ is_published: number; review_status: string | null; approved_at: string | null }>(`SELECT is_published, review_status, approved_at FROM labs WHERE id = ?1`, id)
      expect([row!.is_published, row!.review_status, !!row!.approved_at]).toEqual([1, null, true])
      current = STUDENT
      // Darslar ketma-ket: avval 101 o'tiladi, keyin yangi dars ochiladi
      await run(`UPDATE labs SET sort_order = 1 WHERE id = ?1`, id)
      expect((await call('GET', `/labs/${id}`)).status).toBe(403)
      await run(`INSERT INTO lab_progress (user_id, lab_id, video_done_at) VALUES (1, 101, '2026-01-01')`)
      expect((await call('GET', `/labs/${id}`)).status).toBe(200)
      // O'qituvchiga "tasdiqlandi" xabari
      expect((await loadNotifications(db, TEACHER, 'uz')).items.find((i) => i.kind === 'lab_approved')).toMatchObject({ id: `lab_approved:${id}`, title: 'Yangi dars', href: `/lab/${id}` })
    })

    it("admin izoh bilan qaytaradi (izohsiz bo'lmaydi); o'qituvchi tuzatib qayta yuboradi", async () => {
      const id = (await call<{ data: { id: number } }>('POST', '/teach/labs', { title_uz: 'Yangi dars', course_id: 10, youtube: VIDEO, is_published: true })).json.data.id
      current = ADMIN
      expect((await call('POST', `/admin/labs/${id}/review`, { action: 'return', note: '  ' })).status).toBe(400)
      expect((await call('POST', `/admin/labs/${id}/review`, { action: 'return', note: 'Video ovozi yo‘q' })).status).toBe(200)
      expect(await one(`SELECT is_published, review_status, review_note FROM labs WHERE id = ?1`, id)).toEqual({ is_published: 0, review_status: 'returned', review_note: 'Video ovozi yo‘q' })
      expect((await loadNotifications(db, TEACHER, 'uz')).items.find((i) => i.kind === 'lab_returned')).toMatchObject({ title: 'Yangi dars', body: 'Video ovozi yo‘q', href: `/oqituvchi/laboratoriyalar/${id}` })

      current = TEACHER
      // Qoralama holida saqlasa izoh saqlanib turadi
      await call('PUT', `/teach/labs/${id}`, { title_uz: 'Yangi dars', course_id: 10, youtube: VIDEO, is_published: false })
      expect(await one(`SELECT review_status, review_note FROM labs WHERE id = ?1`, id)).toEqual({ review_status: 'returned', review_note: 'Video ovozi yo‘q' })
      const again = await call<{ data: { pending: boolean } }>('PUT', `/teach/labs/${id}`, { title_uz: 'Yangi dars', course_id: 10, youtube: VIDEO, is_published: true })
      expect(again.json.data.pending).toBe(true)
      expect(await one(`SELECT is_published, review_status, review_note FROM labs WHERE id = ?1`, id)).toEqual({ is_published: 0, review_status: 'review', review_note: null })
    })

    it("tasdiqlangan darsni o'qituvchi tahrirlasa yoki yashirib qayta ochsa, qayta tekshiruv so'ralmaydi", async () => {
      const edit = await call<{ data: { pending: boolean } }>('PUT', '/teach/labs/101', { title_uz: 'Ochiq dars 2', course_id: 10, youtube: VIDEO, is_published: true })
      expect(edit.json.data.pending).toBe(false)
      await call('PUT', '/teach/labs/101', { title_uz: 'Ochiq dars 2', course_id: 10, youtube: VIDEO, is_published: false })
      expect(await one(`SELECT is_published FROM labs WHERE id = 101`)).toEqual({ is_published: 0 })
      await call('PUT', '/teach/labs/101', { title_uz: 'Ochiq dars 2', course_id: 10, youtube: VIDEO, is_published: true })
      expect(await one(`SELECT is_published, review_status FROM labs WHERE id = 101`)).toEqual({ is_published: 1, review_status: null })
    })

    it("qoralama kursdagi dars kurs bilan birga tekshiriladi: kurs tasdiqlansa darsi ham tasdiqlangan bo'ladi", async () => {
      const made = await call<{ data: { id: number; pending: boolean } }>('POST', '/teach/labs', { title_uz: 'Excel: kirish', course_id: 11, youtube: VIDEO, is_published: true })
      expect(made.json.data.pending).toBe(false)
      expect(await one(`SELECT is_published, review_status, approved_at FROM labs WHERE id = ?1`, made.json.data.id)).toEqual({ is_published: 1, review_status: null, approved_at: null })
      current = ADMIN
      expect((await call('POST', '/admin/courses/11/review', { action: 'approve' })).status).toBe(200)
      expect((await one<{ approved_at: string | null }>(`SELECT approved_at FROM labs WHERE id = ?1`, made.json.data.id))!.approved_at).toBeTruthy()
    })
  })

  describe('T6: kurs holatlari va izoh bilan qaytarish', () => {
    it("qoralama -> tekshiruvda -> qaytarildi (izoh) -> tekshiruvda -> e'lon qilingan", async () => {
      // Darssiz kursni yuborib bo'lmaydi
      expect((await call('POST', '/teach/courses/11/submit')).status).toBe(409)
      await call('POST', '/teach/labs', { title_uz: 'Excel: kirish', course_id: 11, youtube: VIDEO, is_published: true })
      expect((await loadNotifications(db, ADMIN, 'uz')).items.some((i) => i.kind === 'courses_pending')).toBe(false)

      expect((await call('POST', '/teach/courses/11/submit')).status).toBe(200)
      expect(await one(`SELECT review_status, is_published FROM courses WHERE id = 11`)).toEqual({ review_status: 'review', is_published: 0 })
      expect((await loadNotifications(db, ADMIN, 'uz')).items.find((i) => i.kind === 'courses_pending')).toMatchObject({ count: 1, title: 'Excel' })

      current = ADMIN
      expect((await call('POST', '/admin/courses/11/review', { action: 'return' })).status).toBe(400)
      expect((await call('POST', '/admin/courses/11/review', { action: 'return', note: 'Tavsif yetarli emas' })).status).toBe(200)
      expect(await one(`SELECT review_status, review_note, is_published FROM courses WHERE id = 11`)).toEqual({ review_status: 'returned', review_note: 'Tavsif yetarli emas', is_published: 0 })
      expect((await loadNotifications(db, TEACHER, 'uz')).items.find((i) => i.kind === 'course_returned')).toMatchObject({ title: 'Excel', body: 'Tavsif yetarli emas' })
      expect((await loadNotifications(db, ADMIN, 'uz')).items.some((i) => i.kind === 'courses_pending')).toBe(false)

      current = TEACHER
      const mine = await call<{ data: { id: number; review_status: string; review_note: string | null }[] }>('GET', '/teach/courses')
      expect(mine.json.data.find((c) => c.id === 11)).toMatchObject({ review_status: 'returned', review_note: 'Tavsif yetarli emas' })
      expect((await call('POST', '/teach/courses/11/submit')).status).toBe(200)
      expect(await one(`SELECT review_status, review_note FROM courses WHERE id = 11`)).toEqual({ review_status: 'review', review_note: null })

      current = ADMIN
      expect((await call('POST', '/admin/courses/11/review', { action: 'approve' })).status).toBe(200)
      const row = await one<{ review_status: string; is_published: number; published_at: string | null }>(`SELECT review_status, is_published, published_at FROM courses WHERE id = 11`)
      expect([row!.review_status, row!.is_published, !!row!.published_at]).toEqual(['approved', 1, true])
      expect((await loadNotifications(db, TEACHER, 'uz')).items.some((i) => i.kind === 'course_approved')).toBe(true)
    })

    it("o'qituvchi birovning kursini yubora olmaydi, e'lon qilingan kurs qayta yuborilmaydi", async () => {
      current = as(8, 'teacher')
      expect((await call('POST', '/teach/courses/11/submit')).status).toBe(404)
      current = TEACHER
      expect((await call('POST', '/teach/courses/10/submit')).status).toBe(409)
      current = STUDENT
      expect((await call('POST', '/admin/courses/11/review', { action: 'approve' })).status).toBe(403)
    })
  })

  describe("A8: bo'sh kontent e'lon qilinmaydi", () => {
    it("video, slayd, simulyatsiya va testsiz dars e'lon qilinmaydi", async () => {
      current = ADMIN
      const empty = await call('POST', '/admin/labs', { title_uz: 'Bo‘sh', course_id: 10, is_published: true })
      expect([empty.status, empty.json.error]).toEqual([400, 'lab_empty'])
      // Qoralama holida saqlash mumkin
      expect((await call('POST', '/admin/labs', { title_uz: 'Bo‘sh', course_id: 10 })).status).toBe(201)
      // Faqat testi bor dars e'lon qilinadi
      expect((await call('POST', '/admin/labs', { title_uz: 'Test', course_id: 10, is_published: true, questions: [question] })).status).toBe(201)
      // Hech narsaga biriktirilmagan dars e'lon qilinmaydi
      const loose = await call('POST', '/admin/labs', { title_uz: 'Egasiz', youtube: VIDEO, is_published: true })
      expect([loose.status, loose.json.error]).toEqual([400, 'lab_unattached'])
      // E'lon qilingan darsdan hamma narsani olib tashlab saqlab bo'lmaydi
      expect((await call('PUT', '/admin/labs/101', { title_uz: 'Ochiq dars', course_id: 10, is_published: true })).status).toBe(400)
    })

    it("darssiz kurs e'lon qilinmaydi (yaratishda ham, tahrirda ham, tasdiqlashda ham)", async () => {
      current = ADMIN
      expect((await call('POST', '/admin/courses', { title_uz: 'Yangi', is_published: true })).json.error).toBe('course_no_labs')
      const put = await call('PUT', '/admin/courses/11', { title_uz: 'Excel', teacher_id: 9, is_published: true })
      expect([put.status, put.json.error]).toEqual([409, 'course_no_labs'])
      expect((await call('POST', '/admin/courses/11/review', { action: 'approve' })).status).toBe(409)
      // Darsi bor, lekin tayyor deb belgilanmagan: baribir yo'q
      await run(`INSERT INTO labs (id, course_id, title_uz, youtube_id, is_published) VALUES (111, 11, 'Qoralama dars', ?1, 0)`, VIDEO)
      expect((await call('PUT', '/admin/courses/11', { title_uz: 'Excel', teacher_id: 9, is_published: true })).status).toBe(409)
      await run(`UPDATE labs SET is_published = 1 WHERE id = 111`)
      expect((await call('PUT', '/admin/courses/11', { title_uz: 'Excel', teacher_id: 9, is_published: true })).status).toBe(200)
      expect(await one(`SELECT review_status FROM courses WHERE id = 11`)).toEqual({ review_status: 'approved' })
      // Allaqachon e'lon qilingan kursni tahrirlash darslar soniga bog'liq emas
      await run(`DELETE FROM labs WHERE course_id = 11`)
      expect((await call('PUT', '/admin/courses/11', { title_uz: 'Excel 2', teacher_id: 9, is_published: true })).status).toBe(200)
    })
  })

  describe('T3: qoralama darsni sinov rejimida tekshirish', () => {
    beforeEach(async () => {
      await run(`INSERT INTO labs (id, course_id, title_uz, youtube_id, is_published) VALUES (111, 11, 'Qoralama dars', ?1, 1)`, VIDEO)
      await run(`INSERT INTO lab_questions (id, lab_id, prompt_uz, options_json, correct_index) VALUES (501, 111, 'S1', '["a","b"]', 1), (502, 111, 'S2', '["a","b"]', 0)`)
    })

    it("muallif testni topshiradi: natija va to'g'ri javoblar ko'rinadi, bazaga hech narsa yozilmaydi", async () => {
      const page = await call<{ trial: boolean }>('GET', '/labs/111')
      expect([page.status, page.json.trial]).toEqual([200, true])
      const bad = await call<{ percent: number; passed: boolean; trial: boolean; gained: number; retryAt: string | null; review: { id: number; ok: boolean }[] }>('POST', '/labs/111/test', { answers: { 501: 0, 502: 0 } })
      expect([bad.status, bad.json.percent, bad.json.passed, bad.json.trial, bad.json.gained, bad.json.retryAt]).toEqual([200, 50, false, true, 0, null])
      // Sinovda yiqilganda ham qaysi savol xato ekani ko'rinadi va kutish vaqti qo'yilmaydi
      expect(bad.json.review.map((r) => [r.id, r.ok])).toEqual([
        [501, false],
        [502, true],
      ])
      const good = await call<{ passed: boolean }>('POST', '/labs/111/test', { answers: { 501: 1, 502: 0 } })
      expect(good.json.passed).toBe(true)
      const done = await call<{ gained: number; trial: boolean }>('POST', '/labs/111/complete', { part: 'video' })
      expect([done.status, done.json.gained, done.json.trial]).toEqual([200, 0, true])
      expect(await one(`SELECT COUNT(*) AS n FROM lab_progress WHERE lab_id = 111`)).toEqual({ n: 0 })
      expect(await one(`SELECT COUNT(*) AS n FROM points_ledger WHERE user_id = 9`)).toEqual({ n: 0 })
      expect(await one(`SELECT COUNT(*) AS n FROM enrollments WHERE course_id = 11`)).toEqual({ n: 0 })
    })

    it("o'quvchi va boshqa o'qituvchi qoralama darsni sinay olmaydi; e'lon qilingan darsda sinov rejimi yo'q", async () => {
      for (const who of [STUDENT, as(8, 'teacher')]) {
        current = who
        expect((await call('GET', '/labs/111')).status).toBe(404)
        expect((await call('POST', '/labs/111/test', { answers: {} })).status).toBe(404)
      }
      current = STUDENT
      expect((await call<{ trial: boolean }>('GET', '/labs/101')).json.trial).toBe(false)
    })
  })

  describe('A4, A7: foydalanuvchilar ro‘yxati', () => {
    beforeEach(async () => {
      current = ADMIN
      const rows = Array.from({ length: 60 }, (_, i) => `(${100 + i}, ${5000 + i}, 'Talaba${i}', 'student')`).join(', ')
      await run(`INSERT INTO users (id, telegram_id, first_name, role) VALUES ${rows}`)
      await run(`UPDATE users SET is_blocked = 1 WHERE id IN (100, 159)`)
    })
    type Page = { data: { id: number }[]; page: number; pages: number; total: number; blocked: number }

    it('haqiqiy umumiy son va sahifalash', async () => {
      const first = await call<Page>('GET', '/admin/users')
      expect([first.json.total, first.json.pages, first.json.page, first.json.data.length, first.json.blocked]).toEqual([65, 2, 1, 50, 2])
      const second = await call<Page>('GET', '/admin/users?page=2')
      expect([second.json.page, second.json.data.length]).toEqual([2, 15])
      const ids = new Set([...first.json.data, ...second.json.data].map((u) => u.id))
      expect(ids.size).toBe(65)
      // Mavjud bo'lmagan sahifa oxirgisiga keltiriladi
      expect((await call<Page>('GET', '/admin/users?page=99')).json.page).toBe(2)
      expect((await call<Page>('GET', '/admin/users?role=teacher')).json.total).toBe(2)
    })

    it("to'liq ism, kirillcha kichik harf, @username va Telegram ID bo'yicha topadi", async () => {
      const find = async (q: string) => (await call<Page>('GET', `/admin/users?q=${encodeURIComponent(q)}`)).json.data.map((u) => u.id)
      expect(await find('Ali Valiyev')).toEqual([1])
      expect(await find('valiyev ali')).toEqual([1])
      expect(await find('лола')).toEqual([2])
      expect(await find('КАРИМОВА')).toEqual([2])
      expect(await find('@ali_v')).toEqual([1])
      expect(await find('555000111')).toEqual([2])
      expect(await find('5550')).toEqual([2])
      // % va _ oddiy belgi: hammasini qaytarib yubormaydi
      expect(await find('%')).toEqual([])
      expect(caseVariants('лола к')).toEqual(['лола к', 'ЛОЛА К', 'Лола К'])
    })
  })

  describe("A10: kursni o'chirish oqibati", () => {
    it("o'quvchisi bor kurs tasdiqsiz o'chmaydi; pullik kurs ishlatilgan bo'lsa umuman o'chmaydi", async () => {
      current = ADMIN
      await run(`INSERT INTO enrollments (user_id, course_id) VALUES (1, 10), (2, 10)`)
      const list = await call<{ data: { id: number; student_count: number }[] }>('GET', '/admin/courses')
      expect(list.json.data.find((c) => c.id === 10)!.student_count).toBe(2)

      const first = await call('DELETE', '/admin/courses/10')
      expect([first.status, first.json.error, first.json.students]).toEqual([409, 'has_students', 2])
      expect(await one(`SELECT COUNT(*) AS n FROM courses WHERE id = 10`)).toEqual({ n: 1 })

      await run(`UPDATE courses SET price = 500000 WHERE id = 10`)
      const paid = await call('DELETE', '/admin/courses/10', { confirm: true })
      expect([paid.status, paid.json.error]).toEqual([409, 'paid_course_in_use'])

      await run(`UPDATE courses SET price = NULL WHERE id = 10`)
      expect((await call('DELETE', '/admin/courses/10', { confirm: true })).status).toBe(200)
      expect(await one(`SELECT COUNT(*) AS n FROM courses WHERE id = 10`)).toEqual({ n: 0 })
      // O'quvchisi yo'q kurs avvalgidek darhol o'chadi
      expect((await call('DELETE', '/admin/courses/11')).status).toBe(200)
    })
  })

  describe('A11: sertifikatlar bo‘limi', () => {
    type List = { data: { id: number; code: string; revoked_at: string | null; revoke_note: string | null }[]; total: number; all: number; revoked: number }
    beforeEach(async () => {
      await run(
        `INSERT INTO certificates (id, code, user_id, course_id, full_name, course_title_uz, labs_count, avg_score) VALUES
           (1, 'ZE-AAAAA-BBBBB', 1, 10, 'Ali Valiyev', 'Python', 1, 90), (2, 'ZE-CCCCC-DDDDD', 2, 10, 'Лола Каримова', 'Python', 1, 80)`,
      )
      current = ADMIN
    })

    it("ro'yxat va qidiruv: ism, kurs yoki kod bo'yicha", async () => {
      const all = await call<List>('GET', '/admin/certificates')
      expect([all.json.total, all.json.all, all.json.revoked]).toEqual([2, 2, 0])
      const find = async (q: string) => (await call<List>('GET', `/admin/certificates?q=${encodeURIComponent(q)}`)).json.data.map((r) => r.id)
      expect(await find('лола')).toEqual([2])
      expect(await find('ze-aaaaa')).toEqual([1])
      expect(await find('python')).toHaveLength(2)
      expect(await find('yo‘q')).toEqual([])
    })

    it("bekor qilingan sertifikat tekshiruvda haqiqiy emas deb chiqadi; tiklash mumkin", async () => {
      expect((await call('POST', '/admin/certificates/1/revoke', { note: 'Xato berilgan' })).status).toBe(200)
      expect((await call('POST', '/admin/certificates/1/revoke')).status).toBe(404)
      const revoked = await call<List>('GET', '/admin/certificates?status=revoked')
      expect(revoked.json.data.map((r) => [r.id, r.revoke_note, !!r.revoked_at])).toEqual([[1, 'Xato berilgan', true]])
      expect(revoked.json.revoked).toBe(1)
      current = null
      expect((await call<{ valid: boolean }>('GET', '/certificates/ZE-AAAAA-BBBBB')).json.valid).toBe(false)

      current = ADMIN
      expect((await call('POST', '/admin/certificates/1/restore')).status).toBe(200)
      current = null
      expect((await call<{ valid: boolean }>('GET', '/certificates/ZE-AAAAA-BBBBB')).json.valid).toBe(true)
      current = TEACHER
      expect((await call('GET', '/admin/certificates')).status).toBe(403)
      expect((await call('POST', '/admin/certificates/2/revoke')).status).toBe(403)
    })
  })

  describe('A12: ikki tilli maydonlar va banner muddati', () => {
    it("banner: ruscha belgi, izoh va tugma saqlanadi; muddat tekshiriladi va ommaviy ro'yxatga ta'sir qiladi", async () => {
      current = ADMIN
      const body = { placement: 'hero', title_uz: 'Yangi', title_ru: 'Новый', badge_uz: 'Bepul', badge_ru: 'Бесплатно', subtitle_ru: 'Описание', cta_ru: 'Открыть', is_active: true }
      const made = await call<{ data: { id: number } }>('POST', '/admin/banners', { ...body, starts_at: '2020-01-01T00:00:00Z', ends_at: '2099-01-01T00:00:00Z' })
      expect(made.status).toBe(201)
      const id = made.json.data.id
      expect(await one(`SELECT badge_ru, subtitle_ru, cta_ru, starts_at, ends_at FROM banners WHERE id = ?1`, id)).toEqual({
        badge_ru: 'Бесплатно',
        subtitle_ru: 'Описание',
        cta_ru: 'Открыть',
        starts_at: '2020-01-01 00:00:00',
        ends_at: '2099-01-01 00:00:00',
      })
      const shown = async () => (await call<{ data: { id: number; badge: string | null }[] }>('GET', '/banners?lang=ru')).json.data.find((b) => b.id === id)
      expect((await shown())!.badge).toBe('Бесплатно')

      // Ruscha maydon va muddat yuborilmasa o'zgarmaydi
      expect((await call('PUT', `/admin/banners/${id}`, { placement: 'hero', title_uz: 'Yangi 2', is_active: true })).status).toBe(200)
      expect(await one(`SELECT title_ru, badge_ru, ends_at FROM banners WHERE id = ?1`, id)).toEqual({ title_ru: 'Новый', badge_ru: 'Бесплатно', ends_at: '2099-01-01 00:00:00' })

      // Muddati tugagan banner ko'rsatilmaydi
      expect((await call('PUT', `/admin/banners/${id}`, { ...body, starts_at: '2020-01-01T00:00:00Z', ends_at: '2020-02-01T00:00:00Z' })).status).toBe(200)
      expect(await shown()).toBeUndefined()
      // Bo'sh muddat = cheklanmagan
      await call('PUT', `/admin/banners/${id}`, { ...body, starts_at: '', ends_at: '' })
      expect(await one(`SELECT starts_at, ends_at FROM banners WHERE id = ?1`, id)).toEqual({ starts_at: null, ends_at: null })
      expect(await shown()).toBeDefined()

      const wrong = await call('PUT', `/admin/banners/${id}`, { ...body, starts_at: '2026-05-01T00:00:00Z', ends_at: '2026-04-01T00:00:00Z' })
      expect([wrong.status, wrong.json.error, wrong.json.field]).toEqual([400, 'invalid_dates', 'ends_at'])
      expect((await call('PUT', `/admin/banners/${id}`, { ...body, starts_at: 'ertaga' })).json.field).toBe('starts_at')
    })

    it("e'lon: rus tilidagi foydalanuvchiga ruscha matn, bo'lmasa o'zbekchasi", async () => {
      current = ADMIN
      await call('POST', '/admin/announcements', { title: 'Yangi kurs', body: 'Ochildi', title_ru: 'Новый курс', body_ru: 'Открыт', audience: 'all' })
      await call('POST', '/admin/announcements', { title: 'Faqat o‘zbekcha', body: 'Matn', audience: 'all' })
      const texts = async (locale: 'uz' | 'ru') =>
        (await loadNotifications(db, STUDENT, locale)).items.filter((i) => i.kind === 'announcement').map((i) => [i.title, i.body]).sort()
      expect(await texts('uz')).toEqual([
        ['Faqat o‘zbekcha', 'Matn'],
        ['Yangi kurs', 'Ochildi'],
      ])
      expect(await texts('ru')).toEqual([
        ['Faqat o‘zbekcha', 'Matn'],
        ['Новый курс', 'Открыт'],
      ])
    })

    it("test variantlari: ruscha matn saqlanadi, rus tilida ko'rsatiladi va tahrirda yo'qolmaydi", async () => {
      current = ADMIN
      const q = { prompt_uz: 'Poytaxt?', prompt_ru: 'Столица?', options: ['Toshkent', 'Samarqand'], options_ru: ['Ташкент', ''], correct_index: 0 }
      const made = await call<{ data: { id: number } }>('POST', '/admin/labs', { title_uz: 'Geografiya', course_id: 10, is_published: true, questions: [q] })
      const id = made.json.data.id
      const form = await call<{ questions: { options: string[]; options_ru: string[] | null }[] }>('GET', `/admin/labs/${id}`)
      expect(form.json.questions[0]).toMatchObject({ options: ['Toshkent', 'Samarqand'], options_ru: ['Ташкент', ''] })

      current = STUDENT
      await run(`INSERT INTO lab_progress (user_id, lab_id, video_done_at) VALUES (1, 101, '2026-01-01')`)
      type Q = { prompt: string; options: string[] }
      const ru = await call<{ questions: Q[] }>('GET', `/labs/${id}?lang=ru`)
      // Tarjimasi bo'sh variant o'zbekchasi bilan to'ldiriladi
      expect(ru.json.questions[0]).toMatchObject({ prompt: 'Столица?', options: ['Ташкент', 'Samarqand'] })
      expect((await call<{ questions: Q[] }>('GET', `/labs/${id}`)).json.questions[0].options).toEqual(['Toshkent', 'Samarqand'])

      // Eski forma (options_ru yubormaydi) saqlasa ruscha variantlar qoladi; soni mos kelmasa xato
      current = ADMIN
      const { options_ru: _omit, ...plain } = q
      await call('PUT', `/admin/labs/${id}`, { title_uz: 'Geografiya', course_id: 10, is_published: true, questions: [plain] })
      expect(await one(`SELECT options_ru_json FROM lab_questions WHERE lab_id = ?1`, id)).toEqual({ options_ru_json: '["Ташкент",""]' })
      const wrong = await call('PUT', `/admin/labs/${id}`, { title_uz: 'Geografiya', course_id: 10, is_published: true, questions: [{ ...q, options_ru: ['Ташкент'] }] })
      expect([wrong.status, wrong.json.error]).toEqual([400, 'question_options_invalid'])
    })
  })

  describe('T5: kurs o‘quvchilari faolligi', () => {
    type Activity = { course: { labs: number; tests: number }; data: { id: number; started: number; passed: number; avg_score: number | null; last_at: string | null; has_cert: boolean }[] }
    beforeEach(async () => {
      await run(`INSERT INTO lab_questions (lab_id, prompt_uz, options_json, correct_index) VALUES (101, 'S', '["a","b"]', 0)`)
      await run(`INSERT INTO enrollments (user_id, course_id) VALUES (1, 10), (2, 10)`)
      await run(`INSERT INTO lab_progress (user_id, lab_id, video_done_at, best_score, test_passed_at, test_attempts, updated_at) VALUES (1, 101, '2026-12-01 10:00:00', 85, '2026-12-01 10:30:00', 2, '2026-12-01 10:30:00')`)
    })

    it("o'qituvchi o'z kursida kim nimani o'tganini ko'radi", async () => {
      const res = await call<Activity>('GET', '/teach/courses/10/students')
      expect(res.status).toBe(200)
      expect(res.json.course).toMatchObject({ labs: 1, tests: 1 })
      // Faol o'quvchi birinchi, hali boshlamagani keyin
      expect(res.json.data).toEqual([
        expect.objectContaining({ id: 1, started: 1, passed: 1, avg_score: 85, last_at: '2026-12-01 10:30:00', has_cert: false }),
        expect.objectContaining({ id: 2, started: 0, passed: 0, avg_score: null, last_at: null }),
      ])
    })

    it("boshqa o'qituvchi va o'quvchi ko'ra olmaydi; admin istalgan kursni ko'radi", async () => {
      current = as(8, 'teacher')
      expect((await call('GET', '/teach/courses/10/students')).status).toBe(404)
      current = STUDENT
      expect((await call('GET', '/teach/courses/10/students')).status).toBe(403)
      current = ADMIN
      expect((await call<Activity>('GET', '/teach/courses/10/students')).json.data).toHaveLength(2)
    })
  })
})
