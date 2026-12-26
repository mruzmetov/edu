import { beforeEach, describe, expect, it } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv, SessionUser } from '../lib/session'
import { loadNotifications, toIso } from '../lib/notifications'
import { createTestD1 } from '../testing/d1'
import { notifications } from './notifications'
import { adminContent } from './adminContent'
import { dashboard } from './dashboard'

const probe = await createTestD1()

describe('toIso', () => {
  it("bazadagi UTC vaqtini va ISO qiymatni bir xil ko'rinishga keltiradi", () => {
    expect(toIso('2026-12-20 17:12:56')).toBe('2026-12-20T17:12:56.000Z')
    expect(toIso('2026-12-20T17:12:56.000Z')).toBe('2026-12-20T17:12:56.000Z')
    expect(toIso(null)).toBe('')
    expect(toIso('nomalum')).toBe('')
  })
})

describe.skipIf(!probe)('Bildirishnomalar', () => {
  let db: D1Database
  let env: Env
  let current: SessionUser | null
  const NOW = new Date('2026-12-21T10:00:00.000Z')
  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      c.set('user', current)
      await next()
    })
    .route('/notifications', notifications)
    .route('/admin', adminContent)
    .route('/dashboard', dashboard)

  const call = (method: string, path: string, body?: unknown) =>
    app.request(path, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }, env, { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext)
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const one = <T = Record<string, unknown>>(sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).first<T>()
  const as = (id: number, role: SessionUser['role']): SessionUser => ({ id, telegramId: 1000 + id, firstName: 'Sinov', lastName: null, username: null, role, locale: 'uz' })
  const at = (days: number, hours = 0) => new Date(NOW.getTime() + days * 86_400_000 + hours * 3_600_000)
  const iso = (days: number, hours = 0) => at(days, hours).toISOString()
  const sql = (days: number, hours = 0) => iso(days, hours).slice(0, 19).replace('T', ' ')
  const load = (user: SessionUser, locale: 'uz' | 'ru' = 'uz') => loadNotifications(db, user, locale, NOW)
  const kinds = async (user: SessionUser) => (await load(user)).items.map((i) => i.kind)

  const STUDENT = as(1, 'student')
  const TEACHER = as(9, 'teacher')
  const ADMIN = as(7, 'admin')

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db } as unknown as Env
    await run(`INSERT INTO users (id, telegram_id, first_name, last_name, role) VALUES (1, 1001, 'Ali', NULL, 'student'), (2, 1002, 'Vali', NULL, 'student'), (7, 1007, 'Admin', NULL, 'admin'), (9, 1009, 'Zinnura', 'Ustoz', 'teacher')`)
    await run(`INSERT INTO courses (id, slug, title_uz, title_ru, is_published, teacher_id, created_at) VALUES (10, 'python', 'Python', 'Питон', 1, 9, ?1)`, sql(-60))
    await run(`INSERT INTO enrollments (user_id, course_id, created_at) VALUES (1, 10, ?1)`, sql(-20))
    current = STUDENT
  })

  it("hech narsa bo'lmasa ro'yxat bo'sh", async () => {
    expect(await load(STUDENT)).toEqual({ items: [], unread: 0, seenAt: null })
  })

  describe('tadbirlar', () => {
    it("faqat yaqin 7 kundagi, foydalanuvchi ko'ra oladigan tadbirlar chiqadi", async () => {
      await run(
        `INSERT INTO events (id, title, starts_at, audience, course_id, created_at) VALUES
          (1, 'Ertangi dars', ?1, 'all', NULL, ?5), (2, 'Uzoq tadbir', ?2, 'all', NULL, ?5), (3, 'Otgan tadbir', ?3, 'all', NULL, ?5),
          (4, 'Ustozlar yigilishi', ?1, 'teachers', NULL, ?5), (5, 'Kurs darsi', ?4, 'course', 10, ?5)`,
        iso(1),
        iso(9),
        iso(-1),
        iso(2),
        sql(-30),
      )
      const s = await load(STUDENT)
      expect(s.items.map((i) => i.id).sort()).toEqual(['event:1', 'event:5'])
      expect(s.items.find((i) => i.id === 'event:1')).toMatchObject({ kind: 'event', title: 'Ertangi dars', when: iso(1), href: '/kalendar', unread: true })
      // kursga yozilmagan o'quvchi kurs tadbirini ko'rmaydi, o'qituvchi esa o'zinikini ko'radi
      expect((await load(as(2, 'student'))).items.map((i) => i.id)).toEqual(['event:1'])
      expect((await load(TEACHER)).items.map((i) => i.id).sort()).toEqual(['event:1', 'event:4', 'event:5'])
    })

    it("paydo bo'lgan vaqt: 7 kunlik oynaga kirgan payt yoki kech yaratilgan bo'lsa yaratilgan payt", async () => {
      await run(`INSERT INTO events (id, title, starts_at, created_at) VALUES (1, 'Eski', ?1, ?2), (2, 'Bugun qoshilgan', ?1, ?3)`, iso(3), sql(-30), sql(0, -1))
      const items = (await load(STUDENT)).items
      expect(items.map((i) => [i.id, i.at])).toEqual([
        ['event:2', iso(0, -1)],
        ['event:1', iso(-4)],
      ])
    })
  })

  describe("o'quvchi", () => {
    it("yozilgan kursidagi topshirilmagan darsning yaqin muddati chiqadi, topshirilgani chiqmaydi", async () => {
      await run(
        `INSERT INTO labs (id, course_id, title_uz, is_published, due_at, created_at) VALUES (101, 10, 'Birinchi', 1, ?1, ?3), (102, 10, 'Ikkinchi', 1, ?1, ?3), (103, 10, 'Uzoq', 1, ?2, ?3), (104, 10, 'Yashirin', 0, ?1, ?3)`,
        iso(2),
        iso(20),
        sql(-40),
      )
      await run(`INSERT INTO lab_progress (user_id, lab_id, test_passed_at) VALUES (1, 102, datetime('now'))`)
      const items = (await load(STUDENT)).items
      expect(items.map((i) => i.id)).toEqual(['deadline:101'])
      expect(items[0]).toMatchObject({ kind: 'deadline', title: 'Birinchi', course: 'Python', when: iso(2), href: '/lab/101' })
      expect(await kinds(as(2, 'student'))).toEqual([])
    })

    it("yozilgandan keyin qo'shilgan yangi dars chiqadi; avvalgi, eski va tasdiqlanmagan kursniki chiqmaydi", async () => {
      await run(`INSERT INTO courses (id, slug, title_uz, is_published, teacher_id) VALUES (11, 'qoralama', 'Qoralama', 0, 9)`)
      await run(`INSERT INTO enrollments (user_id, course_id, created_at) VALUES (1, 11, ?1)`, sql(-20))
      await run(
        `INSERT INTO labs (id, course_id, title_uz, title_ru, is_published, created_at) VALUES
          (201, 10, 'Yangi dars', 'Новый урок', 1, ?1), (202, 10, 'Yozilishdan oldingi', NULL, 1, ?2), (203, 10, 'Yangi, lekin yashirin', NULL, 0, ?1), (204, 11, 'Qoralama kurs darsi', NULL, 1, ?1)`,
        sql(-2),
        sql(-25),
      )
      const uz = await load(STUDENT)
      expect(uz.items.map((i) => i.id)).toEqual(['new_lab:201'])
      expect(uz.items[0]).toMatchObject({ kind: 'new_lab', title: 'Yangi dars', course: 'Python', at: iso(-2), href: '/lab/201' })
      expect((await load(STUDENT, 'ru')).items[0]).toMatchObject({ title: 'Новый урок', course: 'Питон' })
    })

    it("yangi darsning muddati ham yaqin bo'lsa, u faqat bir marta (muddat sifatida) chiqadi", async () => {
      await run(`INSERT INTO labs (id, course_id, title_uz, is_published, due_at, created_at) VALUES (201, 10, 'Yangi va muddatli', 1, ?1, ?2)`, iso(3), sql(-1))
      expect((await load(STUDENT)).items.map((i) => i.id)).toEqual(['deadline:201'])
    })

    it("yaqinda berilgan sertifikat chiqadi, bekor qilingani chiqmaydi", async () => {
      await run(
        `INSERT INTO certificates (code, user_id, course_id, full_name, course_title_uz, labs_count, issued_at, revoked_at) VALUES
          ('ZE-AAAAA-BBBBB', 1, 10, 'Ali', 'Python', 1, ?1, NULL), ('ZE-CCCCC-DDDDD', 1, NULL, 'Ali', 'Eski kurs', 1, ?2, NULL), ('ZE-EEEEE-FFFFF', 1, NULL, 'Ali', 'Bekor', 1, ?1, ?1)`,
        sql(-1),
        sql(-90),
      )
      const items = (await load(STUDENT)).items
      expect(items).toHaveLength(1)
      expect(items[0]).toMatchObject({ id: 'certificate:ZE-AAAAA-BBBBB', kind: 'certificate', title: 'Python', href: '/sertifikat/ZE-AAAAA-BBBBB' })
    })
  })

  describe("o'qituvchi va admin", () => {
    it("admin kursni tasdiqlasa o'qituvchiga xabar chiqadi; qayta saqlash vaqtni yangilamaydi", async () => {
      await run(`INSERT INTO courses (id, slug, title_uz, is_published, teacher_id) VALUES (11, 'excel', 'Excel', 0, 9)`)
      // Darssiz kurs e'lon qilinmaydi: tayyor darsi bo'lishi kerak
      await run(`INSERT INTO labs (id, course_id, title_uz, youtube_id, is_published) VALUES (311, 11, 'Dars', 'dQw4w9WgXcQ', 1)`)
      expect(await kinds(TEACHER)).toEqual([])
      current = ADMIN
      const body = { title_uz: 'Excel', teacher_id: 9, is_published: true }
      expect((await call('PUT', '/admin/courses/11', body)).status).toBe(200)
      const first = await one<{ published_at: string }>(`SELECT published_at FROM courses WHERE id = 11`)
      expect(first!.published_at).toMatch(/^\d{4}-\d{2}-\d{2}T/)
      // loadNotifications'ga haqiqiy vaqt beriladi: tasdiq hozir bo'ldi
      const items = (await loadNotifications(db, TEACHER, 'uz')).items
      expect(items).toHaveLength(1)
      expect(items[0]).toMatchObject({ id: 'course_approved:11', kind: 'course_approved', title: 'Excel', href: '/kurslar/excel' })

      await run(`UPDATE courses SET published_at = '2026-01-01T00:00:00.000Z' WHERE id = 11`)
      await call('PUT', '/admin/courses/11', { ...body, title_uz: 'Excel 2' })
      expect(await one(`SELECT published_at FROM courses WHERE id = 11`)).toEqual({ published_at: '2026-01-01T00:00:00.000Z' })
      // yashirilsa vaqt tozalanadi
      await call('PUT', '/admin/courses/11', { ...body, is_published: false })
      expect(await one(`SELECT published_at, is_published FROM courses WHERE id = 11`)).toEqual({ published_at: null, is_published: 0 })
    })

    it("o'qituvchi kursiga shu haftada yozilganlar soni bitta yozuvda", async () => {
      await run(`INSERT INTO enrollments (user_id, course_id, created_at) VALUES (2, 10, ?1)`, sql(-1))
      const items = (await load(TEACHER)).items
      // 1-foydalanuvchi 20 kun oldin yozilgan: hisobga kirmaydi
      expect(items).toHaveLength(1)
      expect(items[0]).toMatchObject({ id: 'new_students:10', kind: 'new_students', title: 'Python', count: 1, at: iso(-1), href: '/oqituvchi/kurslar/10/oquvchilar' })
      expect(await kinds(STUDENT)).toEqual([])
    })

    it("admin: tekshiruvga yuborilgan kurslar bitta 'tasdiq kutmoqda' yozuvida; yuborilmagan qoralama hisobga kirmaydi", async () => {
      await run(`INSERT INTO courses (id, slug, title_uz, is_published, teacher_id, created_at) VALUES (11, 'excel', 'Excel', 0, 9, ?1), (12, 'bosh', 'Bosh qoralama', 0, 9, ?1), (13, 'egasiz', 'Egasiz', 0, NULL, ?1)`, sql(-5))
      await run(`INSERT INTO labs (id, course_id, title_uz, is_published, updated_at) VALUES (301, 11, 'Dars', 1, ?1), (302, 13, 'Dars', 1, ?1), (303, 12, 'Dars', 1, ?1)`, sql(-1))
      // Faqat 11-kurs tekshiruvga yuborilgan; 12-kursning darsi bor, lekin o'qituvchi hali yubormagan
      await run(`UPDATE courses SET review_status = 'review', review_at = ?1 WHERE id = 11`, iso(-1))
      const items = (await load(ADMIN)).items
      expect(items).toHaveLength(1)
      expect(items[0]).toMatchObject({ id: 'courses_pending', kind: 'courses_pending', title: 'Excel', count: 1, at: iso(-1), href: '/admin/kurslar' })
      expect(await kinds(TEACHER)).toEqual([])

      const dash = (await (await call('GET', '/dashboard')).json()) as { role: string; pending: unknown[] }
      expect(dash.role).toBe('student')
      current = ADMIN
      const adminDash = (await (await call('GET', '/dashboard')).json()) as { role: string; pending: unknown[] }
      expect(adminDash.pending).toEqual([{ id: 11, title: 'Excel', teacher: 'Zinnura Ustoz', labs: 1 }])
    })
  })

  describe("o'qilgan belgisi", () => {
    it("kirmagan foydalanuvchi rad etiladi", async () => {
      current = null
      expect((await call('GET', '/notifications')).status).toBe(401)
      expect((await call('POST', '/notifications/seen')).status).toBe(401)
    })

    it("ro'yxat ochilgach hammasi o'qilgan bo'ladi, keyin kelgani yana o'qilmagan", async () => {
      await run(`INSERT INTO events (id, title, starts_at, created_at) VALUES (1, 'Dars', ?1, ?2)`, new Date(Date.now() + 86_400_000).toISOString(), sql(-30))
      const before = (await (await call('GET', '/notifications')).json()) as { unread: number; items: { unread: boolean }[] }
      expect(before.unread).toBe(1)

      expect((await call('POST', '/notifications/seen')).status).toBe(200)
      const after = (await (await call('GET', '/notifications')).json()) as { unread: number; seenAt: string; items: { unread: boolean }[] }
      expect(after.unread).toBe(0)
      expect(after.items).toHaveLength(1)
      expect(after.items[0].unread).toBe(false)
      expect(after.seenAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
      // boshqa foydalanuvchiga ta'sir qilmaydi
      current = as(2, 'student')
      expect(((await (await call('GET', '/notifications')).json()) as { unread: number }).unread).toBe(1)

      // keyin qo'shilgan sertifikat yana o'qilmagan
      current = STUDENT
      await run(`INSERT INTO certificates (code, user_id, full_name, course_title_uz, labs_count, issued_at) VALUES ('ZE-AAAAA-BBBBB', 1, 'Ali', 'Python', 1, ?1)`, new Date(Date.now() + 5000).toISOString().slice(0, 19).replace('T', ' '))
      const later = (await (await call('GET', '/notifications')).json()) as { unread: number; items: { id: string; unread: boolean }[] }
      expect(later.unread).toBe(1)
      expect(later.items.find((i) => i.unread)?.id).toBe('certificate:ZE-AAAAA-BBBBB')
    })

    it("ro'yxat eng yangisidan boshlab tartiblanadi va 20 tadan oshmaydi", async () => {
      for (let i = 1; i <= 25; i++) await run(`INSERT INTO events (id, title, starts_at, created_at) VALUES (?1, ?2, ?3, ?4)`, i, `T${i}`, iso(1, i), sql(-30))
      const items = (await load(STUDENT)).items
      expect(items).toHaveLength(20)
      expect(items[0].id).toBe('event:25')
      expect([...items].sort((a, b) => (a.at < b.at ? 1 : -1)).map((i) => i.id)).toEqual(items.map((i) => i.id))
    })
  })
})
