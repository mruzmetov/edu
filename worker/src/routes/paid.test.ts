import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv, SessionUser } from '../lib/session'
import { avatarUrl, fromBase64, pickPhoto, refreshPhoto, toBase64 } from '../lib/avatar'
import { loadNotifications } from '../lib/notifications'
import { createTestD1 } from '../testing/d1'
import { courses } from './courses'
import { labs } from './labs'
import { admin } from './admin'
import { adminContent } from './adminContent'
import { avatar } from './avatar'
import { certificates } from './certificates'

const probe = await createTestD1()

describe.skipIf(!probe)('Pullik kurs, profil rasmi va tavsiyalar', () => {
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
    .route('/admin', admin)
    .route('/admin', adminContent)
    .route('/avatar', avatar)
    .route('/certificates', certificates)
  const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext
  const raw = (method: string, path: string, body?: unknown) =>
    app.request(path, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }, env, ctx)
  const call = async <T = Record<string, unknown>>(method: string, path: string, body?: unknown) => {
    // O'quvchi testni avval boshlaydi (vaqt shundan hisoblanadi), keyin javob yuboradi
    if (method === 'POST' && path.endsWith('/test')) await call('POST', `${path}/start`)
    const res = await raw(method, path, body)
    return { status: res.status, json: (await res.json()) as T }
  }
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const one = <T = Record<string, unknown>>(sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).first<T>()
  const as = (id: number, role: SessionUser['role']): SessionUser => ({ id, telegramId: 1000 + id, firstName: 'Sinov', lastName: null, username: null, role, locale: 'uz' })
  const STUDENT = as(1, 'student')
  const ADMIN = as(7, 'admin')

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db } as unknown as Env
    await run(`INSERT INTO users (id, telegram_id, first_name, role) VALUES (1, 1001, 'Ali', 'student'), (7, 1007, 'Admin', 'admin'), (9, 1009, 'Ustoz', 'teacher'), (8, 1008, 'Boshqa ustoz', 'teacher')`)
    await run(`INSERT INTO courses (id, slug, title_uz, is_published, teacher_id, price) VALUES (10, 'pullik', 'Pullik kurs', 1, 9, 2400000), (11, 'bepul', 'Bepul kurs', 1, 9, NULL)`)
    await run(
      `INSERT INTO labs (id, course_id, title_uz, is_published, sort_order, youtube_id, is_free_preview) VALUES
        (101, 10, 'Birinchi (bepul)', 1, 1, 'abcdefghijk', 1), (102, 10, 'Ikkinchi', 1, 2, 'abcdefghijk', 0), (103, 10, 'Yashirin', 0, 0, NULL, 0), (111, 11, 'Bepul dars', 1, 1, NULL, 1)`,
    )
    await run(`INSERT INTO lab_questions (lab_id, prompt_uz, options_json, correct_index) VALUES (102, 'Savol', '["a","b"]', 0)`)
    current = STUDENT
  })

  describe('pullik kurs', () => {
    type Detail = { course: { price: number }; enrolled: boolean; access: boolean; labs: { id: number; locked: boolean }[] }

    it("katalog va kurs sahifasida narx bor; to'lovgacha faqat birinchi dars ochiq", async () => {
      const list = await call<{ data: { slug: string; price: number }[] }>('GET', '/courses')
      expect(Object.fromEntries(list.json.data.map((c) => [c.slug, c.price]))).toEqual({ pullik: 2400000, bepul: 0 })

      const d = await call<Detail>('GET', '/courses/pullik')
      expect(d.json.course.price).toBe(2400000)
      expect(d.json).toMatchObject({ enrolled: false, access: false })
      expect(d.json.labs.map((l) => [l.id, l.locked])).toEqual([
        [101, false],
        [102, true],
      ])
      current = null
      expect((await call<Detail>('GET', '/courses/pullik')).json.labs.map((l) => l.locked)).toEqual([false, true])
      expect((await call<Detail>('GET', '/courses/bepul')).json).toMatchObject({ access: true, labs: [{ id: 111, locked: false }] })
    })

    it("o'quvchi pullik kursga o'zi yozila olmaydi, bepul kursga yoziladi", async () => {
      const r = await call('POST', '/courses/10/enroll')
      expect(r.status).toBe(402)
      expect(r.json).toEqual({ error: 'payment_required' })
      expect(await one(`SELECT COUNT(*) AS n FROM enrollments`)).toEqual({ n: 0 })
      expect((await call('POST', '/courses/11/enroll')).status).toBe(200)
    })

    it('qulflangan dars ochilmaydi, bajarilmaydi va testi topshirilmaydi; birinchi dars ochiq', async () => {
      expect((await call('GET', '/labs/101')).status).toBe(200)
      // XP uchun eng kam ko'rish vaqti o'tgan bo'lishi kerak (6-bosqich, S6): dars ancha oldin ochilgan deb belgilanadi
      await run(`UPDATE lab_progress SET opened_at = '2020-01-01T00:00:00.000Z' WHERE user_id = 1 AND lab_id = 101`)
      expect((await call('POST', '/labs/101/complete', { part: 'video' })).status).toBe(200)
      const blocked: [string, string, unknown?][] = [
        ['GET', '/labs/102'],
        ['POST', '/labs/102/complete', { part: 'video' }],
        ['POST', '/labs/102/test', { answers: [0] }],
      ]
      for (const [method, path, body] of blocked) {
        const r = await call(method, path, body)
        expect([path, r.status, r.json]).toMatchObject([path, 402, { error: 'payment_required' }])
      }
      expect((await call('GET', '/labs/102')).json).toEqual({ error: 'payment_required', courseId: 10, courseSlug: 'pullik' })
      expect(await one(`SELECT COUNT(*) AS n FROM lab_progress WHERE lab_id = 102`)).toEqual({ n: 0 })
      expect(await one(`SELECT COUNT(*) AS n FROM points_ledger WHERE ref_id = 102`)).toEqual({ n: 0 })
    })

    it('admin kirishni ochgach hammasi ochiladi; yopsa yana qulflanadi', async () => {
      current = ADMIN
      expect((await call('POST', '/admin/users/1/enroll', { courseId: 10 })).status).toBe(200)
      expect((await call('POST', '/admin/users/1/enroll', { courseId: 999 })).status).toBe(404)
      expect((await call<{ data: number[] }>('GET', '/admin/users/1/enrollments')).json.data).toEqual([10])
      current = STUDENT
      expect((await call<Detail>('GET', '/courses/pullik')).json).toMatchObject({ enrolled: true, access: true, labs: [{ locked: false, waiting: false }, { locked: false, waiting: true }] })
      // To'lov kirishni ochadi, lekin darslar baribir ketma-ket: avval 1-dars
      expect((await call('GET', '/labs/102')).status).toBe(403)
      await run(`INSERT INTO lab_progress (user_id, lab_id, video_done_at) VALUES (1, 101, '2026-12-01')`)
      expect((await call('GET', '/labs/102')).status).toBe(200)
      expect((await call<{ passed: boolean }>('POST', '/labs/102/test', { answers: [0] })).json.passed).toBe(true)
      current = ADMIN
      expect((await call('DELETE', '/admin/users/1/enroll/10')).status).toBe(200)
      current = STUDENT
      expect((await call('GET', '/labs/102')).status).toBe(402)
      // oddiy foydalanuvchi o'ziga kirish ocholmaydi
      expect((await call('POST', '/admin/users/1/enroll', { courseId: 10 })).status).toBe(403)
    })

    it("admin va kurs muallifi to'lovsiz ko'radi, boshqa o'qituvchi ko'rmaydi", async () => {
      current = ADMIN
      expect((await call('GET', '/labs/102')).status).toBe(200)
      current = as(9, 'teacher')
      expect((await call('GET', '/labs/102')).status).toBe(200)
      expect((await call('POST', '/courses/10/enroll')).status).toBe(200)
      current = as(8, 'teacher')
      expect((await call('GET', '/labs/102')).status).toBe(402)
      expect((await call('POST', '/courses/10/enroll')).status).toBe(402)
    })

    it("sertifikat pullik kursda faqat kirish ochilgach beriladi", async () => {
      // Test faqat bepul tanishuv darsida: uni topshirish sertifikat uchun yetarli bo'lmasligi kerak
      await run(`UPDATE lab_questions SET lab_id = 101`)
      expect((await call<{ passed: boolean }>('POST', '/labs/101/test', { answers: [0] })).json.passed).toBe(true)
      expect((await call('GET', '/certificates/course/10')).json).toMatchObject({ total: 1, done: 1, eligible: false })
      const denied = await call('POST', '/certificates', { courseId: 10, fullName: 'Ali Valiyev' })
      expect([denied.status, denied.json]).toEqual([402, { error: 'payment_required' }])
      expect(await one(`SELECT COUNT(*) AS n FROM certificates`)).toEqual({ n: 0 })

      await run(`INSERT INTO enrollments (user_id, course_id) VALUES (1, 10)`)
      expect((await call('GET', '/certificates/course/10')).json).toMatchObject({ eligible: true })
      expect((await call<{ created: boolean }>('POST', '/certificates', { courseId: 10, fullName: 'Ali Valiyev' })).json.created).toBe(true)
    })

    it("narxni admin o'rnatadi: manfiy yoki bo'sh qiymat bepul degani", async () => {
      current = ADMIN
      await call('PUT', '/admin/courses/11', { title_uz: 'Bepul kurs', is_published: true, teacher_id: 9, price: '950000' })
      expect(await one(`SELECT price FROM courses WHERE id = 11`)).toEqual({ price: 950000 })
      await call('PUT', '/admin/courses/11', { title_uz: 'Bepul kurs', is_published: true, teacher_id: 9, price: -5 })
      expect(await one(`SELECT price FROM courses WHERE id = 11`)).toEqual({ price: null })
      const created = await call<{ data: { id: number } }>('POST', '/admin/courses', { title_uz: 'Yangi pullik', price: 1200000.9 })
      expect(await one(`SELECT price FROM courses WHERE id = ?1`, created.json.data.id)).toEqual({ price: 1200000 })
    })
  })

  describe('Telegram profil rasmi', () => {
    const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 250, 0, 128])
    const sizes = [
      { file_id: 'big', file_unique_id: 'u-big', width: 640, height: 640 },
      { file_id: 'small', file_unique_id: 'u-small', width: 160, height: 160 },
      { file_id: 'mid', file_unique_id: 'u-mid', width: 320, height: 320 },
    ]
    const telegram = (photos: unknown[][], calls: string[] = []) =>
      (async (url: string) => {
        calls.push(url.replace(/bot[^/]+/, 'bot***'))
        if (url.endsWith('/getUserProfilePhotos')) return new Response(JSON.stringify({ ok: true, result: { total_count: photos.length, photos } }))
        if (url.endsWith('/getFile')) return new Response(JSON.stringify({ ok: true, result: { file_path: 'profile_photos/file_1.jpg' } }))
        if (url.includes('/file/bot')) return new Response(JPEG)
        return new Response('{}', { status: 404 })
      }) as unknown as typeof fetch
    const withToken = () => ({ DB: db, TELEGRAM_BOT_TOKEN: 'TEST' })

    it("eng kichik, lekin kamida 160 px li o'lcham tanlanadi; base64 aylanishi baytlarni saqlaydi", () => {
      expect(pickPhoto(sizes)?.file_id).toBe('small')
      expect(pickPhoto([{ file_id: 'tiny', file_unique_id: 't', width: 90, height: 90 }])?.file_id).toBe('tiny')
      expect(pickPhoto([])).toBeNull()
      expect(pickPhoto(undefined)).toBeNull()
      expect([...fromBase64(toBase64(JPEG.buffer))]).toEqual([...JPEG])
      expect(avatarUrl(3, 'AQAD x')).toBe('/api/avatar/3?v=AQAD%20x')
      expect(avatarUrl(3, null)).toBeNull()
    })

    it('rasm olinadi, saqlanadi va faqat kirgan foydalanuvchiga beriladi', async () => {
      const calls: string[] = []
      expect(await refreshPhoto(withToken(), 1, 1001, telegram([sizes], calls))).toBe('updated')
      expect(calls).toHaveLength(3)
      expect(await one(`SELECT photo_v FROM users WHERE id = 1`)).toEqual({ photo_v: 'u-small' })

      const res = await raw('GET', '/avatar/1')
      expect(res.status).toBe(200)
      expect(res.headers.get('content-type')).toBe('image/jpeg')
      expect(res.headers.get('cache-control')).toContain('private')
      expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([...JPEG])
      expect((await raw('GET', '/avatar/7')).status).toBe(404)
      expect((await raw('GET', '/avatar/abc')).status).toBe(404)
      current = null
      expect((await raw('GET', '/avatar/1')).status).toBe(401)
    })

    it("rasm o'zgarmagan bo'lsa qayta yuklanmaydi; o'chirilgan bo'lsa nusxa ham o'chadi", async () => {
      await refreshPhoto(withToken(), 1, 1001, telegram([sizes]))
      const calls: string[] = []
      expect(await refreshPhoto(withToken(), 1, 1001, telegram([sizes], calls))).toBe('same')
      expect(calls).toHaveLength(1)
      expect(await refreshPhoto(withToken(), 1, 1001, telegram([]))).toBe('none')
      expect(await one(`SELECT photo_v FROM users WHERE id = 1`)).toEqual({ photo_v: null })
      expect(await one(`SELECT COUNT(*) AS n FROM user_photos`)).toEqual({ n: 0 })
      expect((await one<{ photo_checked_at: string }>(`SELECT photo_checked_at FROM users WHERE id = 1`))!.photo_checked_at).toMatch(/^\d{4}-/)
    })

    it("token bo'lmasa yoki Telegram xato qaytarsa kirishga xalaqit bermaydi", async () => {
      expect(await refreshPhoto({ DB: db }, 1, 1001, telegram([sizes]))).toBe('skipped')
      const broken = (async () => {
        throw new Error('network')
      }) as unknown as typeof fetch
      expect(await refreshPhoto(withToken(), 1, 1001, broken)).toBe('error')
      const denied = (async () => new Response(JSON.stringify({ ok: false, description: 'Forbidden' }), { status: 403 })) as unknown as typeof fetch
      expect(await refreshPhoto(withToken(), 1, 1001, denied)).toBe('error')
      expect(await one(`SELECT photo_v FROM users WHERE id = 1`)).toEqual({ photo_v: null })
    })
  })

  describe('tavsiyalar', () => {
    const NOW = new Date('2026-12-21T10:00:00.000Z')
    const sql = (days: number) =>
      new Date(NOW.getTime() + days * 86_400_000)
        .toISOString()
        .slice(0, 19)
        .replace('T', ' ')
    const kinds = async () => (await loadNotifications(db, STUDENT, 'uz', NOW)).items.map((i) => [i.kind, i.title, i.href])

    it("kursda 3 kundan beri dars o'tilmagan bo'lsa keyingi dars tavsiya qilinadi", async () => {
      await run(`INSERT INTO enrollments (user_id, course_id, created_at) VALUES (1, 10, ?1)`, sql(-10))
      await run(`UPDATE labs SET created_at = ?1`, sql(-60))
      // 1-dars 5 kun oldin topshirilgan: keyingisi 102
      await run(`INSERT INTO lab_progress (user_id, lab_id, video_done_at, updated_at) VALUES (1, 101, ?1, ?1)`, sql(-5))
      const items = (await loadNotifications(db, STUDENT, 'uz', NOW)).items
      expect(items).toHaveLength(1)
      expect(items[0]).toMatchObject({
        id: 'continue:10',
        kind: 'continue',
        title: 'Ikkinchi',
        course: 'Pullik kurs',
        href: '/lab/102',
        at: new Date(NOW.getTime() - 2 * 86_400_000).toISOString(),
      })
      // kecha shug'ullangan bo'lsa tavsiya yo'q
      await run(`UPDATE lab_progress SET updated_at = ?1`, sql(-1))
      expect(await kinds()).toEqual([])
      // juda eski (30 kundan oshgan) bo'lsa ham bezovta qilinmaydi
      await run(`UPDATE lab_progress SET updated_at = ?1`, sql(-45))
      await run(`UPDATE enrollments SET created_at = ?1`, sql(-50))
      expect(await kinds()).toEqual([])
    })

    it("kurs tugatilgan, sertifikat olinmagan bo'lsa sertifikat tavsiya qilinadi", async () => {
      await run(`INSERT INTO enrollments (user_id, course_id, created_at) VALUES (1, 10, ?1)`, sql(-10))
      await run(`UPDATE labs SET created_at = ?1`, sql(-60))
      await run(`INSERT INTO lab_progress (user_id, lab_id, test_passed_at, updated_at) VALUES (1, 101, ?1, ?1), (1, 102, ?2, ?2)`, sql(-5), sql(-4))
      expect(await kinds()).toEqual([['certificate_ready', 'Pullik kurs', '/kurslar/pullik']])
      await run(`INSERT INTO certificates (code, user_id, course_id, full_name, course_title_uz, labs_count, issued_at) VALUES ('ZE-AAAAA-BBBBB', 1, 10, 'Ali', 'Pullik kurs', 2, ?1)`, sql(-40))
      expect(await kinds()).toEqual([])
    })
  })
})
