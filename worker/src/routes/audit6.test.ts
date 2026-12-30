import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import { type AppEnv, type SessionUser, loadUser, SESSION_COOKIE, SESSION_HOURS } from '../lib/session'
import { sha256 } from '../lib/crypto'
import { DELETED_NAME } from '../lib/account'
import { loadNotifications } from '../lib/notifications'
import { MIN_VIEW_MS, testRevision, viewWaitSec } from '../lib/testGuard'
import { cleanup } from '../cleanup'
import { createTestD1 } from '../testing/d1'
import { admin } from './admin'
import { adminChat, PAGE_THREADS } from './adminChat'
import { adminContent, slugify } from './adminContent'
import { attestation } from './attestation'
import { auth, MAX_ATTEMPTS } from './auth'
import { calendar } from './calendar'
import { certificates } from './certificates'
import { dashboard } from './dashboard'
import { labs } from './labs'
import { sitemap } from './seo'
import { telegram } from './telegram'

/**
 * Tekshiruv ro'yxati, 6-bosqich: o'zlashtirish hisobi, XP tekshiruvi, profil, SEO va tartib
 * (S4, S6, S7, S9, S10, S11, M10, A13, T8, X4, X6).
 */
const probe = await createTestD1()
const SECRET = 'test-webhook-secret-1234'
const LONG_AGO = '2020-01-01T00:00:00.000Z'

describe('A13. Kirillcha nomdan o\'qiladigan manzil', () => {
  it('rus va o\'zbek kirill harflari lotinga o\'tadi', () => {
    expect(slugify('Основы Python')).toBe('osnovi-python')
    expect(slugify('Журнал учёта')).toBe('jurnal-uchyota')
    expect(slugify('Ўзбек тили: қоидалар')).toBe('ozbek-tili-qoidalar')
    expect(slugify("O'zbek tili")).toBe('ozbek-tili')
    expect(slugify('Щи да каша')).toBe('shi-da-kasha')
  })
})

describe('S6 va T8. Sof funksiyalar', () => {
  it('ko\'rish vaqti: ochilmagan darsda to\'liq, vaqt o\'tgach nol', () => {
    const now = Date.parse('2026-03-10T08:00:00.000Z')
    expect(viewWaitSec('video', null, now)).toBe(MIN_VIEW_MS.video / 1000)
    expect(viewWaitSec('video', new Date(now - 10_000).toISOString(), now)).toBe(20)
    expect(viewWaitSec('slides', new Date(now - MIN_VIEW_MS.slides).toISOString(), now)).toBe(0)
    expect(viewWaitSec('sim', LONG_AGO, now)).toBe(0)
  })

  it('test belgisi savol, variant yoki to\'g\'ri javob o\'zgarsa o\'zgaradi', () => {
    const base = [
      { id: 1, correct_index: 0, options_json: '["a","b"]' },
      { id: 2, correct_index: 1, options_json: '["c","d"]' },
    ]
    const rev = testRevision(base)
    expect(testRevision(base.map((q) => ({ ...q })))).toBe(rev)
    expect(testRevision([{ ...base[0], correct_index: 1 }, base[1]])).not.toBe(rev)
    expect(testRevision([{ ...base[0], options_json: '["b","a"]' }, base[1]])).not.toBe(rev)
    expect(testRevision([base[0]])).not.toBe(rev)
    expect(testRevision([...base, { id: 3, correct_index: 0, options_json: '["x","y"]' }])).not.toBe(rev)
  })
})

describe.skipIf(!probe)('6-bosqich', () => {
  let db: D1Database
  let env: Env
  let current: SessionUser | null

  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      c.set('user', current)
      await next()
    })
    .route('/labs', labs)
    .route('/dashboard', dashboard)
    .route('/attestation', attestation)
    .route('/certificates', certificates)
    .route('/calendar', calendar)
    .route('/auth', auth)
    .route('/admin/chat', adminChat)
    .route('/admin', admin)
    .route('/admin', adminContent)

  const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext
  const raw = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    app.request(`https://zinnuraxon.uz${path}`, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined || method === 'GET' ? undefined : JSON.stringify(body) }, env, ctx)
  const call = async <T = Record<string, unknown>>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    // O'quvchi testni avval boshlaydi (vaqt shundan hisoblanadi), keyin javob yuboradi
    if (method === 'POST' && path.endsWith('/test')) await call('POST', `${path}/start`)
    const res = await raw(method, path, body, headers)
    return { status: res.status, json: (await res.json()) as T }
  }
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const one = <T = Record<string, unknown>>(sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).first<T>()
  const all = async <T = Record<string, unknown>>(sql: string, ...p: unknown[]) => (await db.prepare(sql).bind(...p).all<T>()).results
  const as = (id: number, role: SessionUser['role'], locale: 'uz' | 'ru' = 'uz'): SessionUser => ({ id, telegramId: 1000 + id, firstName: 'Ali', lastName: null, username: null, role, locale })
  const STUDENT = as(1, 'student')
  const OTHER = as(2, 'student')
  const ADMIN = as(7, 'admin')
  const TEACHER = as(9, 'teacher')
  /** Dars ancha oldin ochilgan: ko'rish vaqti tekshiruvi o'tadi */
  const openedLongAgo = (labId: number, userId = 1) =>
    run(
      `INSERT INTO lab_progress (user_id, lab_id, opened_at) VALUES (?1, ?2, ?3)
       ON CONFLICT (user_id, lab_id) DO UPDATE SET opened_at = excluded.opened_at`,
      userId,
      labId,
      LONG_AGO,
    )
  const xpOf = async (userId = 1) => (await one<{ xp: number }>(`SELECT COALESCE(SUM(points), 0) AS xp FROM points_ledger WHERE user_id = ?1`, userId))!.xp

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db, TELEGRAM_WEBHOOK_SECRET: SECRET, TELEGRAM_BOT_USERNAME: 'sinov_bot' } as unknown as Env
    await run(
      `INSERT INTO users (id, telegram_id, first_name, last_name, role, locale) VALUES
        (1, 1001, 'Ali', 'Valiyev', 'student', 'uz'), (2, 1002, 'Olga', NULL, 'student', 'ru'), (7, 1007, 'Admin', NULL, 'admin', 'uz'), (9, 1009, 'Ustoz', NULL, 'teacher', 'uz')`,
    )
    await run(`INSERT INTO attestation_subjects (id, slug, name_uz, name_ru) VALUES (500, 'sinov-fani', 'Pedagogika', 'Педагогика')`)
    await run(
      `INSERT INTO courses (id, slug, title_uz, title_ru, is_published, teacher_id, published_at) VALUES
        (10, 'python', 'Python asoslari', 'Основы Python', 1, 9, '2026-01-05 10:00:00'), (11, 'qoralama', 'Qoralama kurs', NULL, 0, 9, NULL)`,
    )
    // 101: video + test; 102: faqat video (testi yo'q); 103: taqdimot + simulyatsiya + test; 201, 202: attestatsiya fani darslari
    await run(
      `INSERT INTO labs (id, course_id, subject_id, title_uz, title_ru, is_published, sort_order, youtube_id, presentation_url, simulation_url) VALUES
        (101, 10, NULL, 'Kirish', 'Введение', 1, 1, 'abcdefghijk', NULL, NULL),
        (102, 10, NULL, 'Faqat video', NULL, 1, 2, 'abcdefghijk', NULL, NULL),
        (103, 10, NULL, 'Amaliyot', NULL, 1, 3, NULL, 'https://docs.google.com/presentation/d/x/embed', 'https://phet.colorado.edu/sims/html/x.html'),
        (201, NULL, 500, 'Fan darsi', 'Урок предмета', 1, 1, NULL, NULL, NULL),
        (202, NULL, 500, 'Fan: faqat video', NULL, 1, 2, 'abcdefghijk', NULL, NULL)`,
    )
    await run(
      `INSERT INTO lab_questions (id, lab_id, prompt_uz, options_json, correct_index, sort_order) VALUES
        (1, 101, 'Birinchi', '["a","b"]', 0, 1), (2, 101, 'Ikkinchi', '["c","d"]', 1, 2), (3, 103, 'Uchinchi', '["e","f"]', 0, 1), (4, 201, 'Fan savoli', '["g","h"]', 1, 1)`,
    )
    await run(`INSERT INTO enrollments (user_id, course_id) VALUES (1, 10)`)
    current = STUDENT
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  // ---------------------------------------------------------------------------------------------
  describe('S4. Yagona o\'zlashtirish hisobi', () => {
    type Dash = { courses: { id: number; total: number; done: number }[]; subjects: { id: number; total: number; done: number; avg: number | null }[] }
    const pass = (labId: number, userId = 1, score = 100) =>
      run(
        `INSERT INTO lab_progress (user_id, lab_id, best_score, test_attempts, test_passed_at, opened_at) VALUES (?1, ?2, ?3, 1, datetime('now'), ?4)
         ON CONFLICT (user_id, lab_id) DO UPDATE SET best_score = excluded.best_score, test_passed_at = excluded.test_passed_at`,
        userId,
        labId,
        score,
        LONG_AGO,
      )

    it('testi yo\'q dars hisobga kirmaydi: kabinet, sertifikat va bildirishnoma bir xil sonni ko\'rsatadi', async () => {
      const before = await call<Dash>('GET', '/dashboard')
      expect(before.json.courses).toEqual([expect.objectContaining({ id: 10, total: 2, done: 0 })])
      expect((await call('GET', '/certificates/course/10')).json).toMatchObject({ total: 2, done: 0, eligible: false })

      await pass(101)
      expect((await call<Dash>('GET', '/dashboard')).json.courses[0]).toMatchObject({ total: 2, done: 1 })
      expect((await call('GET', '/certificates/course/10')).json).toMatchObject({ total: 2, done: 1, eligible: false })
      let notes = await loadNotifications(db, STUDENT, 'uz')
      expect(notes.items.some((n) => n.kind === 'certificate_ready')).toBe(false)

      // Testli darslarning hammasi topshirildi; testi yo'q 102-dars ochilmagan bo'lsa ham kurs tugagan hisoblanadi
      await pass(103)
      const done = await call<Dash>('GET', '/dashboard')
      expect(done.json.courses[0]).toMatchObject({ total: 2, done: 2 })
      expect((await call('GET', '/certificates/course/10')).json).toMatchObject({ total: 2, done: 2, eligible: true })
      notes = await loadNotifications(db, STUDENT, 'uz')
      expect(notes.items.filter((n) => n.kind === 'certificate_ready').map((n) => n.href)).toEqual(['/kurslar/python'])
      // Tugagan kursda "davom eting" tavsiyasi chiqmaydi (testi yo'q dars navbatdagi dars bo'lib qolmaydi)
      await run(`UPDATE lab_progress SET updated_at = datetime('now', '-5 days') WHERE user_id = 1`)
      await run(`UPDATE enrollments SET created_at = datetime('now', '-9 days') WHERE user_id = 1`)
      notes = await loadNotifications(db, STUDENT, 'uz')
      expect(notes.items.some((n) => n.kind === 'continue')).toBe(false)
    })

    it('faqat testsiz darslardan iborat kurs "tugagan" bo\'lib qolmaydi', async () => {
      await run(`DELETE FROM lab_questions WHERE lab_id IN (101, 103)`)
      expect((await call<Dash>('GET', '/dashboard')).json.courses[0]).toMatchObject({ total: 0, done: 0 })
      expect((await call('GET', '/certificates/course/10')).json).toMatchObject({ total: 0, eligible: false })
    })

    it('S10: attestatsiya fanlari natijasi kabinetda; fan ro\'yxatida ham o\'sha hisob', async () => {
      expect((await call<Dash>('GET', '/dashboard')).json.subjects).toEqual([])
      await pass(201, 1, 80)
      expect((await call<Dash>('GET', '/dashboard')).json.subjects).toEqual([{ id: 500, slug: 'sinov-fani', name: 'Pedagogika', total: 1, done: 1, avg: 80 }])
      expect((await call<Dash>('GET', '/dashboard?lang=ru')).json.subjects[0]).toMatchObject({ name: 'Педагогика' })
      const list = await call<{ data: { id: number; labCount: number; testCount: number; done: number }[] }>('GET', '/attestation/subjects')
      expect(list.json.data.filter((s) => s.id === 500)).toEqual([expect.objectContaining({ id: 500, labCount: 2, testCount: 1, done: 1 })])
    })
  })

  // ---------------------------------------------------------------------------------------------
  describe('S6 va S7. XP faqat ko\'rish vaqti o\'tgach; simulyatsiya eslab qolinadi', () => {
    it('darsni ochmasdan yuborilgan so\'rov XP bermaydi, hisob shu paytdan boshlanadi', async () => {
      const r = await call('POST', '/labs/101/complete', { part: 'video' })
      expect(r.status).toBe(429)
      expect(r.json).toEqual({ error: 'too_early', waitSec: MIN_VIEW_MS.video / 1000 })
      expect(await xpOf()).toBe(0)
      const p = await one<{ opened_at: string | null; video_done_at: string | null }>(`SELECT opened_at, video_done_at FROM lab_progress WHERE user_id = 1 AND lab_id = 101`)
      expect(p!.opened_at).toBeTruthy()
      expect(p!.video_done_at).toBeNull()
      // Qayta-qayta yuborish vaqtni qisqartirmaydi ham, uzaytirmaydi ham
      const again = await call<{ waitSec: number }>('POST', '/labs/101/complete', { part: 'video' })
      expect(again.status).toBe(429)
      expect(again.json.waitSec).toBeGreaterThan(MIN_VIEW_MS.video / 1000 - 5)
      expect((await one<{ opened_at: string }>(`SELECT opened_at FROM lab_progress WHERE user_id = 1 AND lab_id = 101`))!.opened_at).toBe(p!.opened_at)
    })

    it('dars ochilgach vaqt o\'tsa XP beriladi; takroriy so\'rov qayta bermaydi va kutmaydi', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-03-10T08:00:00.000Z'))
      expect((await call('GET', '/labs/101')).status).toBe(200)
      vi.setSystemTime(new Date('2026-03-10T08:00:10.000Z'))
      expect((await call<{ waitSec: number }>('POST', '/labs/101/complete', { part: 'video' })).json).toEqual({ error: 'too_early', waitSec: 20 })
      vi.setSystemTime(new Date('2026-03-10T08:00:31.000Z'))
      const ok = await call<{ gained: number }>('POST', '/labs/101/complete', { part: 'video' })
      expect(ok.status).toBe(200)
      expect(ok.json.gained).toBe(30)
      const repeat = await call<{ gained: number }>('POST', '/labs/101/complete', { part: 'video' })
      expect(repeat.status).toBe(200)
      expect(repeat.json.gained).toBe(0)
      expect(await xpOf()).toBe(30)
      // Darsni qayta ochish ochilgan vaqtni yangilamaydi
      vi.setSystemTime(new Date('2026-03-10T09:00:00.000Z'))
      await call('GET', '/labs/101')
      expect((await one<{ opened_at: string }>(`SELECT opened_at FROM lab_progress WHERE user_id = 1 AND lab_id = 101`))!.opened_at).toBe('2026-03-10T08:00:00.000Z')
    })

    it('darsda yo\'q bosqich va noma\'lum bosqich rad etiladi', async () => {
      await openedLongAgo(101)
      expect((await call('POST', '/labs/101/complete', { part: 'slides' })).status).toBe(400)
      expect((await call('POST', '/labs/101/complete', { part: 'sim' })).status).toBe(400)
      expect((await call('POST', '/labs/101/complete', { part: 'test' })).status).toBe(400)
      expect((await call('POST', '/labs/101/complete', {})).status).toBe(400)
      expect(await xpOf()).toBe(0)
    })

    it('S7: simulyatsiya bajarilgani saqlanadi va sahifa yangilanganda ham ko\'rinadi', async () => {
      type Lab = { progress: { video: boolean; slides: boolean; sim: boolean; test: boolean } }
      // Darslar ketma-ket ochiladi: oldingi darslar o'tilgan
      await run(`INSERT OR REPLACE INTO lab_progress (user_id, lab_id, video_done_at, slides_done_at, test_passed_at) SELECT 1, id, '2026-01-01', '2026-01-01', '2026-01-01' FROM labs WHERE id IN (101, 102)`)
      expect((await call<Lab>('GET', '/labs/103')).json.progress).toMatchObject({ slides: false, sim: false })
      await openedLongAgo(103)
      expect((await call<{ gained: number }>('POST', '/labs/103/complete', { part: 'sim' })).json.gained).toBe(20)
      expect((await call<{ gained: number }>('POST', '/labs/103/complete', { part: 'slides' })).json.gained).toBe(30)
      expect((await call<Lab>('GET', '/labs/103')).json.progress).toMatchObject({ slides: true, sim: true, test: false })
      expect((await call<{ gained: number }>('POST', '/labs/103/complete', { part: 'sim' })).json.gained).toBe(0)
      expect(await xpOf()).toBe(50)
    })

    it('muallif sinov rejimida kutmaydi va hech narsa yozilmaydi', async () => {
      current = TEACHER
      await run(`INSERT INTO labs (id, course_id, title_uz, is_published, youtube_id) VALUES (301, 11, 'Qoralama dars', 0, 'abcdefghijk')`)
      const r = await call<{ gained: number; trial: boolean }>('POST', '/labs/301/complete', { part: 'video' })
      expect(r.status).toBe(200)
      expect(r.json).toMatchObject({ gained: 0, trial: true })
      expect(await one(`SELECT 1 AS x FROM lab_progress WHERE user_id = 9`)).toBeNull()
    })
  })

  // ---------------------------------------------------------------------------------------------
  describe('T8. Test ochiq turganda savollar tahrirlansa', () => {
    type Lab = { testRev: string; questions: { id: number }[] }

    it('eski belgi bilan kelgan javob baholanmaydi va urinish hisoblanmaydi', async () => {
      const lab = await call<Lab>('GET', '/labs/101?shuffle=1')
      expect(lab.json.testRev).toBeTruthy()
      expect(JSON.stringify(lab.json)).not.toContain('correct_index')

      // Muallif to'g'ri javobni almashtirdi
      await run(`UPDATE lab_questions SET correct_index = 1 WHERE id = 1`)
      const stale = await call<{ error: string; testRev: string }>('POST', '/labs/101/test', { answers: { 1: 0, 2: 1 }, rev: lab.json.testRev })
      expect(stale.status).toBe(409)
      expect(stale.json.error).toBe('test_changed')
      expect(stale.json.testRev).not.toBe(lab.json.testRev)
      expect(await one(`SELECT test_attempts FROM lab_progress WHERE user_id = 1 AND lab_id = 101`)).toEqual({ test_attempts: 0 })

      // Yangi belgi bilan baholanadi
      const fresh = await call<Lab>('GET', '/labs/101')
      expect(fresh.json.testRev).toBe(stale.json.testRev)
      const ok = await call<{ passed: boolean; percent: number }>('POST', '/labs/101/test', { answers: { 1: 1, 2: 1 }, rev: fresh.json.testRev })
      expect(ok.status).toBe(200)
      expect(ok.json).toMatchObject({ passed: true, percent: 100 })
    })

    it('savol qo\'shilsa yoki o\'chirilsa ham belgi mos kelmaydi; belgisiz (eski mijoz) so\'rov avvalgidek ishlaydi', async () => {
      const lab = await call<Lab>('GET', '/labs/101')
      await run(`INSERT INTO lab_questions (id, lab_id, prompt_uz, options_json, correct_index, sort_order) VALUES (9, 101, 'Yangi', '["x","y"]', 0, 3)`)
      expect((await call('POST', '/labs/101/test', { answers: { 1: 0, 2: 1 }, rev: lab.json.testRev })).status).toBe(409)
      await run(`DELETE FROM lab_questions WHERE id = 9`)
      expect((await call('POST', '/labs/101/test', { answers: { 1: 0, 2: 1 }, rev: lab.json.testRev })).status).toBe(200)
      current = OTHER
      expect((await call<{ passed: boolean }>('POST', '/labs/101/test', { answers: { 1: 0, 2: 1 } })).json.passed).toBe(true)
    })
  })

  // ---------------------------------------------------------------------------------------------
  describe('S9. Kalendardagi nomlar sayt tilida', () => {
    it('muddat va tadbirdagi dars hamda kurs nomi ruscha; ruschasi yo\'q bo\'lsa o\'zbekcha', async () => {
      const due = new Date(Date.now() + 2 * 86_400_000)
      await run(`UPDATE labs SET due_at = ?1 WHERE id IN (101, 102)`, due.toISOString())
      await run(`INSERT INTO events (title, starts_at, audience, course_id, kind, created_by) VALUES ('Jonli dars', ?1, 'course', 10, 'live', 9)`, due.toISOString())
      const day = (d: Date) => new Date(d.getTime() + 5 * 3_600_000).toISOString().slice(0, 10)
      const range = `from=${day(new Date())}&to=${day(new Date(Date.now() + 5 * 86_400_000))}`
      type Cal = { deadlines: { labId: number; title: string; course: { title: string } }[]; events: { course: { title: string } | null }[] }

      const uz = await call<Cal>('GET', `/calendar?${range}`)
      expect(uz.json.deadlines.map((d) => [d.labId, d.title, d.course.title])).toEqual([
        [101, 'Kirish', 'Python asoslari'],
        [102, 'Faqat video', 'Python asoslari'],
      ])
      const ru = await call<Cal>('GET', `/calendar?${range}&lang=ru`)
      expect(ru.json.deadlines.map((d) => [d.labId, d.title, d.course.title])).toEqual([
        [101, 'Введение', 'Основы Python'],
        [102, 'Faqat video', 'Основы Python'],
      ])
      expect(ru.json.events[0].course).toMatchObject({ title: 'Основы Python' })
      expect(uz.json.events[0].course).toMatchObject({ title: 'Python asoslari' })
    })
  })

  // ---------------------------------------------------------------------------------------------
  describe('S11. Profil', () => {
    type Profile = { profile: { firstName: string; lastName: string | null; locale: string; remindersOff: boolean; sessions: number; canDelete: boolean } }

    it('kirmagan foydalanuvchiga yopiq', async () => {
      current = null
      for (const [m, p] of [
        ['GET', '/auth/profile'],
        ['PUT', '/auth/profile'],
        ['POST', '/auth/reminders'],
        ['POST', '/auth/sessions/revoke-others'],
        ['DELETE', '/auth/account'],
      ] as const) {
        expect((await call(m, p, {})).status, `${m} ${p}`).toBe(401)
      }
    })

    it('ism o\'zgaradi va Telegramdagi ism uni keyingi kirishda qayta yozmaydi', async () => {
      expect((await call<Profile>('GET', '/auth/profile')).json.profile).toMatchObject({ firstName: 'Ali', lastName: 'Valiyev', locale: 'uz', remindersOff: false, canDelete: true })
      for (const bad of [{ firstName: '' }, { firstName: 'A' }, { firstName: 'Ali<script>' }, { firstName: 'Ali', lastName: '12345' }, { firstName: 'x'.repeat(61) }, {}]) {
        expect((await call('PUT', '/auth/profile', bad)).json, JSON.stringify(bad)).toEqual({ error: 'invalid_name' })
      }
      expect((await call('PUT', '/auth/profile', { firstName: '  Alisher ', lastName: " G'ulomov " })).json).toEqual({ firstName: 'Alisher', lastName: "G'ulomov" })
      expect((await call<Profile>('GET', '/auth/profile')).json.profile).toMatchObject({ firstName: 'Alisher', lastName: "G'ulomov" })
      // Familiyani bo'sh qoldirish mumkin
      expect((await call('PUT', '/auth/profile', { firstName: 'Alisher', lastName: '' })).json).toEqual({ firstName: 'Alisher', lastName: null })

      // Telegram orqali qayta kirish: botga /start <so'rov>. Telegramdagi ism "Ali", username yangilanadi, ism esa qoladi
      await run(`INSERT INTO login_requests (id, ip_hash, expires_at) VALUES ('abcdefghijklmnop1234', 'x', ?1)`, new Date(Date.now() + 600_000).toISOString())
      const hook = (tg: number, first: string) =>
        telegram.request(
          '/webhook',
          {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': SECRET },
            body: JSON.stringify({ update_id: 1, message: { message_id: 1, text: '/start abcdefghijklmnop1234', chat: { id: tg, type: 'private' }, from: { id: tg, is_bot: false, first_name: first, last_name: 'Telegramov', username: 'ali_tg' } } }),
          },
          env,
        )
      expect((await hook(1001, 'Ali')).status).toBe(200)
      expect(await one(`SELECT first_name, last_name, username FROM users WHERE id = 1`)).toEqual({ first_name: 'Alisher', last_name: null, username: 'ali_tg' })
      // Ismini o'zgartirmagan foydalanuvchida avvalgidek Telegramdagi ism yoziladi
      await run(`UPDATE login_requests SET consumed_at = NULL, code_sent_at = NULL, telegram_id = NULL, code_hash = NULL WHERE id = 'abcdefghijklmnop1234'`)
      expect((await hook(1002, 'Olya')).status).toBe(200)
      expect(await one(`SELECT first_name, last_name FROM users WHERE id = 2`)).toEqual({ first_name: 'Olya', last_name: 'Telegramov' })
    })

    it('eslatmalar belgisi saytdan o\'chadi va yonadi', async () => {
      expect((await call('POST', '/auth/reminders', { off: 'yes' })).status).toBe(400)
      expect((await call('POST', '/auth/reminders', { off: true })).json).toEqual({ remindersOff: true })
      expect(await one(`SELECT reminders_off FROM users WHERE id = 1`)).toEqual({ reminders_off: 1 })
      expect((await call<Profile>('GET', '/auth/profile')).json.profile.remindersOff).toBe(true)
      expect((await call('POST', '/auth/reminders', { off: false })).json).toEqual({ remindersOff: false })
      expect(await one(`SELECT reminders_off FROM users WHERE id = 2`)).toEqual({ reminders_off: 0 })
    })

    it('boshqa qurilmalardan chiqish joriy sessiyani va boshqa odamlarnikini qoldiradi', async () => {
      const future = new Date(Date.now() + 86_400_000).toISOString()
      await run(
        `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?1, 1, ?4), (?2, 1, ?4), (?3, 1, ?4), ('other-user', 2, ?4), ('expired', 1, ?5)`,
        await sha256('joriy'),
        await sha256('telefon'),
        await sha256('ish-kompyuteri'),
        future,
        LONG_AGO,
      )
      const cookie = { cookie: `${SESSION_COOKIE}=joriy` }
      expect((await call<Profile>('GET', '/auth/profile', undefined, cookie)).json.profile.sessions).toBe(3)
      expect((await call('POST', '/auth/sessions/revoke-others', {}, cookie)).json).toEqual({ closed: 3 })
      expect(await all(`SELECT token_hash, user_id FROM sessions ORDER BY user_id`)).toEqual([
        { token_hash: await sha256('joriy'), user_id: 1 },
        { token_hash: 'other-user', user_id: 2 },
      ])
      expect((await call<Profile>('GET', '/auth/profile', undefined, cookie)).json.profile.sessions).toBe(1)
    })

    describe('hisobni o\'chirish', () => {
      const seed = async () => {
        await run(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ('s1', 1, ?1)`, new Date(Date.now() + 86_400_000).toISOString())
        await run(`INSERT INTO lab_progress (user_id, lab_id, best_score, test_passed_at) VALUES (1, 101, 100, datetime('now'))`)
        await run(`INSERT INTO points_ledger (user_id, source, ref_id, points) VALUES (1, 'lab_test', 101, 40)`)
        await run(`INSERT INTO user_activity (user_id, day) VALUES (1, '2026-03-10')`)
        await run(`INSERT INTO certificates (user_id, course_id, code, full_name, course_title_uz, labs_count) VALUES (1, 10, 'ZE-AAAAA-BBBBB', 'Ali Valiyev', 'Python asoslari', 2)`)
        await run(`INSERT INTO chat_threads (id, user_id, created_at, updated_at) VALUES (1, 1, ?1, ?1)`, LONG_AGO)
        await run(`INSERT INTO chat_messages (thread_id, sender, body, created_at) VALUES (1, 'user', 'Salom', ?1)`, LONG_AGO)
        await run(`INSERT INTO reminder_log (user_id, ref) VALUES (1, 'event:1')`)
        await run(`INSERT INTO login_requests (id, ip_hash, telegram_id, expires_at) VALUES ('eski-sorov-12345678', 'x', 1001, ?1)`, LONG_AGO)
      }
      const leftovers = async () =>
        Object.fromEntries(
          await Promise.all(
            ['sessions', 'enrollments', 'lab_progress', 'points_ledger', 'user_activity', 'certificates', 'chat_threads', 'reminder_log'].map(async (table) => [
              table,
              (await one<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = 1`))!.n,
            ]),
          ),
        )
      const empty = { sessions: 0, enrollments: 0, lab_progress: 0, points_ledger: 0, user_activity: 0, certificates: 0, chat_threads: 0, reminder_log: 0 }

      it('tasdiqsiz o\'chmaydi; o\'qituvchi va admin hisobi saytdan o\'chirilmaydi', async () => {
        expect((await call('DELETE', '/auth/account', {})).json).toEqual({ error: 'confirm_required' })
        expect((await call('DELETE', '/auth/account', { confirm: 'delete' })).status).toBe(400)
        for (const staff of [TEACHER, ADMIN]) {
          current = staff
          expect((await call<Profile>('GET', '/auth/profile')).json.profile.canDelete).toBe(false)
          const r = await call('DELETE', '/auth/account', { confirm: 'DELETE' })
          expect(r.status).toBe(403)
          expect(r.json).toEqual({ error: 'staff_account' })
        }
        expect((await one<{ n: number }>(`SELECT COUNT(*) AS n FROM users`))!.n).toBe(4)
      })

      it('to\'lovi yo\'q o\'quvchi butunlay o\'chadi, boshqalarning ma\'lumoti qoladi', async () => {
        await seed()
        await run(`INSERT INTO lab_progress (user_id, lab_id, best_score) VALUES (2, 101, 50)`)
        const r = await call('DELETE', '/auth/account', { confirm: 'DELETE' })
        expect(r.json).toEqual({ ok: true, result: 'deleted' })
        expect(await one(`SELECT id FROM users WHERE id = 1`)).toBeNull()
        expect(await leftovers()).toEqual(empty)
        expect(await one(`SELECT COUNT(*) AS n FROM chat_messages`)).toEqual({ n: 0 })
        expect(await one(`SELECT COUNT(*) AS n FROM login_requests WHERE telegram_id = 1001`)).toEqual({ n: 0 })
        expect(await one(`SELECT COUNT(*) AS n FROM lab_progress WHERE user_id = 2`)).toEqual({ n: 1 })
        expect((await one<{ n: number }>(`SELECT COUNT(*) AS n FROM users`))!.n).toBe(3)
      })

      it('to\'lov yozuvi bor o\'quvchi: jurnal qoladi, shaxsiy ma\'lumot va natijalar o\'chadi, Telegram ID bo\'shaydi', async () => {
        await seed()
        await run(`UPDATE users SET username = 'ali', phone = '+998901234567', photo_v = 'v1' WHERE id = 1`)
        await run(`INSERT INTO user_photos (user_id, mime, data_b64) VALUES (1, 'image/jpeg', 'AAAA')`)
        await run(`INSERT INTO course_payments (user_id, course_id, course_title, amount, method, granted_by) VALUES (1, 10, 'Python asoslari', 2400000, 'cash', 7)`)
        const r = await call('DELETE', '/auth/account', { confirm: 'DELETE' })
        expect(r.json).toEqual({ ok: true, result: 'anonymized' })
        expect(await one(`SELECT telegram_id, first_name, last_name, username, phone, photo_v, is_blocked FROM users WHERE id = 1`)).toEqual({
          telegram_id: -1,
          first_name: DELETED_NAME,
          last_name: null,
          username: null,
          phone: null,
          photo_v: null,
          is_blocked: 1,
        })
        expect(await leftovers()).toEqual(empty)
        expect(await one(`SELECT COUNT(*) AS n FROM user_photos`)).toEqual({ n: 0 })
        expect(await one(`SELECT user_id, amount, course_title FROM course_payments`)).toEqual({ user_id: 1, amount: 2400000, course_title: 'Python asoslari' })
        // Shu Telegram hisobi bilan yangi foydalanuvchi ochilishi mumkin
        await run(`INSERT INTO users (telegram_id, first_name) VALUES (1001, 'Ali')`)
        expect((await one<{ n: number }>(`SELECT COUNT(*) AS n FROM users WHERE telegram_id = 1001`))!.n).toBe(1)
      })
    })
  })

  // ---------------------------------------------------------------------------------------------
  describe('A13. Transkripsiyani o\'chirish va chatlar ro\'yxati', () => {
    const VTT = 'WEBVTT\n\n00:00:00.000 --> 00:00:04.000\nSalom\n\n00:00:04.000 --> 00:00:08.000\nDarsni boshlaymiz\n'
    const cues = async () => (await one<{ transcript_json: string | null }>(`SELECT transcript_json FROM labs WHERE id = 101`))!.transcript_json
    const save = (extra: Record<string, unknown>) =>
      call('PUT', '/admin/labs/101', { title_uz: 'Kirish', course_id: 10, youtube: 'https://youtu.be/abcdefghijk', is_published: true, sort_order: 1, pass_percent: 70, ...extra })

    it('bo\'sh qoldirilsa saqlanadi, belgi bilan o\'chadi, yangi matn belgidan ustun', async () => {
      current = ADMIN
      expect((await save({ transcript_text: VTT })).status).toBe(200)
      expect(JSON.parse((await cues())!)).toHaveLength(2)
      await save({})
      expect(JSON.parse((await cues())!)).toHaveLength(2)
      await save({ transcript_clear: 'ha' })
      expect(await cues()).not.toBeNull()
      await save({ transcript_clear: true })
      expect(await cues()).toBeNull()
      await save({ transcript_text: VTT, transcript_clear: true })
      expect(JSON.parse((await cues())!)).toHaveLength(2)
    })

    it('chatlar: ism va username bo\'yicha qidiruv, 100 tadan ortig\'i "yana" bilan', async () => {
      current = ADMIN
      const rows: string[] = []
      const threads: string[] = []
      for (let i = 0; i < PAGE_THREADS + 5; i++) {
        rows.push(`(${100 + i}, ${5000 + i}, 'Mehmon', 'N${i}', ${i === 3 ? "'maxfiy_nik'" : 'NULL'}, 'student')`)
        threads.push(`(${100 + i}, '2026-03-01T00:00:00.000Z', '2026-03-01T00:${String(i % 60).padStart(2, '0')}:00.000Z')`)
      }
      await run(`INSERT INTO users (id, telegram_id, first_name, last_name, username, role) VALUES ${rows.join(', ')}`)
      await run(`INSERT INTO chat_threads (user_id, created_at, updated_at) VALUES ${threads.join(', ')}, (1, '2026-03-02T00:00:00.000Z', '2026-03-02T00:00:00.000Z')`)
      type List = { hasMore: boolean; threads: { user: { id: number; name: string } }[] }

      const first = await call<List>('GET', '/admin/chat/threads')
      expect(first.json.threads).toHaveLength(PAGE_THREADS)
      expect(first.json.hasMore).toBe(true)
      const more = await call<List>('GET', `/admin/chat/threads?limit=${PAGE_THREADS * 2}`)
      expect(more.json.threads).toHaveLength(PAGE_THREADS + 6)
      expect(more.json.hasMore).toBe(false)

      expect((await call<List>('GET', '/admin/chat/threads?q=Valiyev')).json.threads.map((t) => t.user.id)).toEqual([1])
      expect((await call<List>('GET', '/admin/chat/threads?q=Ali%20Val')).json.threads.map((t) => t.user.id)).toEqual([1])
      expect((await call<List>('GET', '/admin/chat/threads?q=%40maxfiy_nik')).json.threads.map((t) => t.user.id)).toEqual([103])
      // LIKE belgilari oddiy matn sifatida qidiriladi
      expect((await call<List>('GET', '/admin/chat/threads?q=%25')).json.threads).toEqual([])
      expect((await call<List>('GET', '/admin/chat/threads?q=yoq-bunday')).json).toMatchObject({ threads: [], hasMore: false })
      current = STUDENT
      expect((await call('GET', '/admin/chat/threads?q=Ali')).status).toBe(403)
    })
  })

  // ---------------------------------------------------------------------------------------------
  describe('M10 va X6. Sayt xaritasi va eskirgan yozuvlarni tozalash', () => {
    it('sitemap: ochiq sahifalar, e\'lon qilingan kurslar va faol fanlar; qoralama yo\'q', async () => {
      await run(`INSERT INTO attestation_subjects (slug, name_uz, is_active) VALUES ('yopiq-fan', 'Yopiq', 0)`)
      const res = await sitemap(env)
      expect(res.headers.get('content-type')).toContain('application/xml')
      const xml = await res.text()
      expect(xml).toContain('<loc>https://zinnuraxon.uz/</loc>')
      expect(xml).toContain('<loc>https://zinnuraxon.uz/kurslar</loc>')
      expect(xml).toContain('<url><loc>https://zinnuraxon.uz/kurslar/python</loc><lastmod>2026-01-05</lastmod></url>')
      expect(xml).toContain('<loc>https://zinnuraxon.uz/attestatsiya/sinov-fani</loc>')
      expect(xml).not.toContain('qoralama')
      expect(xml).not.toContain('yopiq-fan')
      for (const hidden of ['/panel', '/admin', '/profil', '/kirish', '/lab/']) expect(xml).not.toContain(`zinnuraxon.uz${hidden}`)
    })

    it('cron soatiga bir marta muddati o\'tgan sessiya va eski yozuvlarni o\'chiradi', async () => {
      const now = new Date('2026-03-10T08:05:00.000Z')
      await run(
        `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ('eski', 1, '2026-03-10T08:00:00.000Z'), ('yangi', 1, '2026-03-11T08:00:00.000Z'), ('juda-eski', 2, ?1)`,
        LONG_AGO,
      )
      await run(
        `INSERT INTO login_requests (id, ip_hash, expires_at) VALUES ('kecha-1234567890ab', 'x', '2026-03-08T00:00:00.000Z'), ('bugun-1234567890ab', 'x', '2026-03-10T07:00:00.000Z')`,
      )
      await run(`INSERT INTO chat_guest_usage (ip_hash, day, count) VALUES ('a', '2026-03-01', 3), ('a', '2026-03-09', 2)`)

      // Soatning keyingi ishga tushishlarida tozalash o'tkazib yuboriladi
      expect(await cleanup(env, new Date('2026-03-10T08:25:00.000Z'))).toBeNull()
      expect((await one<{ n: number }>(`SELECT COUNT(*) AS n FROM sessions`))!.n).toBe(3)

      expect(await cleanup(env, now)).toEqual({ sessions: 2, logins: 1, guests: 1, practice: 0 })
      expect(await all(`SELECT token_hash FROM sessions`)).toEqual([{ token_hash: 'yangi' }])
      expect(await all(`SELECT id FROM login_requests`)).toEqual([{ id: 'bugun-1234567890ab' }])
      expect(await all(`SELECT day FROM chat_guest_usage`)).toEqual([{ day: '2026-03-09' }])
      expect(await cleanup(env, now)).toEqual({ sessions: 0, logins: 0, guests: 0, practice: 0 })
    })
  })

  // ---------------------------------------------------------------------------------------------
  describe('X4. Kalendar API', () => {
    const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString()
    const event = (extra: Record<string, unknown> = {}) => ({ title: 'Jonli dars', kind: 'live', audience: 'all', startsAt: inDays(1), ...extra })
    const day = (d: Date) => new Date(d.getTime() + 5 * 3_600_000).toISOString().slice(0, 10)
    const view = async () => {
      const r = await call<{ events: { id: number; title: string; canEdit: boolean }[] }>('GET', `/calendar?from=${day(new Date())}&to=${day(new Date(Date.now() + 10 * 86_400_000))}`)
      return r.json.events.map((e) => e.title).sort()
    }

    it('o\'quvchi tadbir yarata, o\'zgartira va o\'chira olmaydi; kirmagan foydalanuvchiga kalendar yopiq', async () => {
      expect((await call('POST', '/calendar/events', event())).status).toBe(403)
      expect((await call('PUT', '/calendar/events/1', event())).status).toBe(403)
      expect((await call('DELETE', '/calendar/events/1')).status).toBe(403)
      current = null
      expect((await call('GET', `/calendar?from=2026-03-01&to=2026-03-31`)).status).toBe(401)
      expect((await raw('GET', '/calendar/export.ics')).status).toBe(401)
    })

    it('kiritilgan ma\'lumot tekshiriladi', async () => {
      current = ADMIN
      const bad: [Record<string, unknown>, string][] = [
        [{ title: '   ' }, 'title_required'],
        [{ startsAt: 'ertaga' }, 'invalid_start'],
        [{ startsAt: undefined }, 'invalid_start'],
        [{ endsAt: inDays(0.5) }, 'invalid_end'],
        [{ audience: 'course' }, 'course_required'],
        [{ locationUrl: 'http://meet.example/x' }, 'invalid_url'],
        [{ locationUrl: 'javascript:alert(1)' }, 'invalid_url'],
      ]
      for (const [extra, error] of bad) {
        const r = await call('POST', '/calendar/events', event(extra))
        expect([r.status, r.json], JSON.stringify(extra)).toEqual([400, { error }])
      }
      expect(await one(`SELECT COUNT(*) AS n FROM events`)).toEqual({ n: 0 })
      expect((await call('GET', '/calendar?from=2026-03-10&to=2026-03-01')).json).toEqual({ error: 'invalid_range' })
      expect((await call('GET', '/calendar?from=2026-01-01&to=2026-12-31')).json).toEqual({ error: 'range_too_large' })
      expect((await call('GET', '/calendar?from=bugun&to=ertaga')).status).toBe(400)
    })

    it('o\'qituvchi faqat o\'z kursi uchun yaratadi va faqat o\'zinikini o\'zgartiradi', async () => {
      await run(`INSERT INTO users (id, telegram_id, first_name, role) VALUES (8, 1008, 'Boshqa ustoz', 'teacher')`)
      await run(`INSERT INTO courses (id, slug, title_uz, is_published, teacher_id) VALUES (12, 'boshqa', 'Boshqa kurs', 1, 8)`)
      current = TEACHER
      expect((await call('POST', '/calendar/events', event())).json).toEqual({ error: 'course_required' })
      expect((await call('POST', '/calendar/events', event({ courseId: 12 }))).status).toBe(403)
      const made = await call<{ data: { id: number } }>('POST', '/calendar/events', event({ courseId: 10, audience: 'all', title: 'Ustoz darsi' }))
      expect(made.status).toBe(201)
      // O'qituvchi "hamma uchun" deb yuborsa ham tadbir faqat kurs o'quvchilariga
      expect(await one(`SELECT audience, course_id, created_by FROM events WHERE id = ?1`, made.json.data.id)).toEqual({ audience: 'course', course_id: 10, created_by: 9 })

      current = as(8, 'teacher')
      expect((await call('PUT', `/calendar/events/${made.json.data.id}`, event({ courseId: 12 }))).status).toBe(403)
      expect((await call('DELETE', `/calendar/events/${made.json.data.id}`)).status).toBe(403)
      expect((await call('DELETE', '/calendar/events/999')).status).toBe(404)
      current = ADMIN
      expect((await call('DELETE', `/calendar/events/${made.json.data.id}`)).json).toEqual({ ok: true })
      expect(await one(`SELECT COUNT(*) AS n FROM events`)).toEqual({ n: 0 })
    })

    it('har kim faqat o\'ziga tegishli tadbirni ko\'radi; .ics eksport ham shunday', async () => {
      current = ADMIN
      for (const e of [
        event({ title: 'Hammaga', audience: 'all' }),
        event({ title: 'Oquvchilarga', audience: 'students' }),
        event({ title: 'Ustozlarga', audience: 'teachers' }),
        event({ title: 'Kurs 10', audience: 'course', courseId: 10 }),
        event({ title: 'Kurs 11', audience: 'course', courseId: 11 }),
      ]) {
        expect((await call('POST', '/calendar/events', e)).status).toBe(201)
      }
      expect(await view()).toEqual(['Hammaga', 'Kurs 10', 'Kurs 11', 'Oquvchilarga', 'Ustozlarga'])
      current = STUDENT // 10-kursga yozilgan
      expect(await view()).toEqual(['Hammaga', 'Kurs 10', 'Oquvchilarga'])
      current = OTHER // hech qaysi kursga yozilmagan
      expect(await view()).toEqual(['Hammaga', 'Oquvchilarga'])
      current = TEACHER // 10 va 11-kurs muallifi
      expect(await view()).toEqual(['Hammaga', 'Kurs 10', 'Kurs 11', 'Ustozlarga'])

      current = OTHER
      const ics = await raw('GET', '/calendar/export.ics')
      expect(ics.headers.get('content-disposition')).toContain('zinnuraxon-kalendar.ics')
      const text = await ics.text()
      expect(text).toContain('BEGIN:VCALENDAR')
      expect(text).toContain('Hammaga')
      expect(text).not.toContain('Kurs 10')
      expect(text).not.toContain('Ustozlarga')
    })
  })

  // ---------------------------------------------------------------------------------------------
  describe('X4. Admin API', () => {
    it('admin bo\'lmaganlarga yopiq', async () => {
      const routes: [string, string][] = [
        ['GET', '/admin/users'],
        ['PATCH', '/admin/users/2'],
        ['GET', '/admin/banners'],
        ['POST', '/admin/banners'],
        ['DELETE', '/admin/banners/1'],
        ['DELETE', '/admin/labs/101'],
        ['GET', '/admin/certificates'],
      ]
      for (const who of [STUDENT, TEACHER]) {
        current = who
        for (const [m, p] of routes) expect((await call(m, p, {})).status, `${who.role} ${m} ${p}`).toBe(403)
      }
      current = null
      for (const [m, p] of routes) expect((await call(m, p, {})).status, `mehmon ${m} ${p}`).toBe(401)
      expect((await one<{ n: number }>(`SELECT COUNT(*) AS n FROM labs`))!.n).toBe(5)
    })

    it('foydalanuvchilar: qidiruv, rol bo\'yicha saralash, rol va bloklash', async () => {
      current = ADMIN
      type Users = { data: { id: number }[]; total: number; blocked: number }
      expect((await call<Users>('GET', '/admin/users')).json).toMatchObject({ total: 4, blocked: 0 })
      expect((await call<Users>('GET', '/admin/users?role=student')).json.data.map((u) => u.id).sort()).toEqual([1, 2])
      expect((await call<Users>('GET', '/admin/users?q=Valiyev%20Ali')).json.data.map((u) => u.id)).toEqual([1])
      expect((await call<Users>('GET', '/admin/users?q=1009')).json.data.map((u) => u.id)).toEqual([9])
      expect((await call<Users>('GET', '/admin/users?q=%25')).json.total).toBe(0)

      expect((await call('PATCH', '/admin/users/7', { role: 'student' })).json).toEqual({ error: 'cannot_modify_self' })
      expect((await call('PATCH', '/admin/users/2', { role: 'direktor' })).json).toEqual({ error: 'invalid_role' })
      expect((await call('PATCH', '/admin/users/999', { role: 'teacher' })).status).toBe(404)
      expect((await call('PATCH', '/admin/users/2', { role: 'teacher' })).json).toEqual({ ok: true })
      expect(await one(`SELECT role, is_blocked FROM users WHERE id = 2`)).toEqual({ role: 'teacher', is_blocked: 0 })

      // Bloklash foydalanuvchining barcha sessiyalarini yopadi
      await run(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ('a', 2, ?1), ('b', 2, ?1), ('c', 1, ?1)`, new Date(Date.now() + 86_400_000).toISOString())
      expect((await call('PATCH', '/admin/users/2', { isBlocked: true })).json).toEqual({ ok: true })
      expect(await one(`SELECT role, is_blocked FROM users WHERE id = 2`)).toEqual({ role: 'teacher', is_blocked: 1 })
      expect(await all(`SELECT token_hash FROM sessions`)).toEqual([{ token_hash: 'c' }])
      expect((await call<Users>('GET', '/admin/users')).json.blocked).toBe(1)
    })

    it('bannerlar: yaratish, tekshiruv va o\'chirish', async () => {
      current = ADMIN
      expect((await call('POST', '/admin/banners', { title_uz: '' })).json).toEqual({ error: 'title_required' })
      expect((await call('POST', '/admin/banners', { title_uz: 'Aksiya', link_url: 'javascript:alert(1)' })).json).toMatchObject({ error: 'invalid_url', field: 'link_url' })
      expect((await call('POST', '/admin/banners', { title_uz: 'Aksiya', starts_at: '2026-05-10', ends_at: '2026-05-01' })).json).toMatchObject({ error: 'invalid_dates', field: 'ends_at' })
      const made = await call<{ data: { id: number } }>('POST', '/admin/banners', { title_uz: 'Aksiya', title_ru: 'Акция', placement: 'login', link_url: '/kurslar', is_active: true })
      expect(made.status).toBe(201)
      expect(await one(`SELECT placement, title_uz, title_ru, link_url FROM banners WHERE id = ?1`, made.json.data.id)).toEqual({ placement: 'login', title_uz: 'Aksiya', title_ru: 'Акция', link_url: '/kurslar' })
      expect((await call('DELETE', `/admin/banners/${made.json.data.id}`)).status).toBe(200)
      expect(await one(`SELECT COUNT(*) AS n FROM banners WHERE id = ?1`, made.json.data.id)).toEqual({ n: 0 })
    })
  })
})

// -----------------------------------------------------------------------------------------------
describe.skipIf(!probe)('X4. Telegram orqali kirish: so\'rov, kod va sessiya', () => {
  let db: D1Database
  let env: Env
  const app = new Hono<AppEnv>().use('*', loadUser).route('/auth', auth)
  const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext
  const post = (path: string, body: unknown = {}, headers: Record<string, string> = {}) =>
    app.request(`https://zinnuraxon.uz${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '1.1.1.1', ...headers }, body: JSON.stringify(body) }, env, ctx)
  const json = async <T = Record<string, unknown>>(res: Response) => (await res.json()) as T
  const me = async (cookie?: string) => json<{ user: { id: number; firstName: string; role: string } | null }>(await app.request('https://zinnuraxon.uz/auth/me', { headers: cookie ? { cookie } : {} }, env, ctx))
  /** Foydalanuvchi botda "Start"ni bosadi: bot javobidagi 6 xonali kod qaytadi */
  const startInBot = async (requestId: string, tg = 555, first = 'Ali') => {
    const res = await telegram.request(
      '/webhook',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-telegram-bot-api-secret-token': SECRET },
        body: JSON.stringify({ update_id: 1, message: { message_id: 1, text: `/start ${requestId}`, chat: { id: tg, type: 'private' }, from: { id: tg, is_bot: false, first_name: first } } }),
      },
      env,
    )
    const text = ((await res.json()) as { text: string }).text
    return /<code>(\d{6})<\/code>/.exec(text)?.[1] ?? null
  }
  const begin = async (lang?: string) => json<{ requestId: string; botUrl: string }>(await post('/auth/telegram/start', lang ? { lang } : {}))
  const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, '0')
  const sessionCookie = (res: Response) => (res.headers.get('set-cookie') ?? '').split(';')[0]

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db, TELEGRAM_WEBHOOK_SECRET: SECRET, TELEGRAM_BOT_USERNAME: 'sinov_bot', ADMIN_TELEGRAM_IDS: '777, 778' } as unknown as Env
  })

  it('to\'liq yo\'l: havola, botdagi kod, sessiya, /me va chiqish', async () => {
    const start = await begin('ru')
    expect(start.botUrl).toBe(`https://t.me/sinov_bot?start=${start.requestId}`)
    // Kod hali yuborilmagan
    expect(await json(await post('/auth/telegram/verify', { requestId: start.requestId, code: '123456' }))).toEqual({ error: 'code_not_sent' })

    const code = await startInBot(start.requestId)
    expect(code).toMatch(/^\d{6}$/)
    // Kod bazada ochiq saqlanmaydi
    const stored = await db.prepare(`SELECT code_hash FROM login_requests WHERE id = ?1`).bind(start.requestId).first<{ code_hash: string }>()
    expect(stored!.code_hash).not.toContain(code!)

    const res = await post('/auth/telegram/verify', { requestId: start.requestId, code: `${code!.slice(0, 3)} ${code!.slice(3)}` })
    expect(res.status).toBe(200)
    expect((await json<{ user: { firstName: string; role: string; locale: string } }>(res)).user).toMatchObject({ firstName: 'Ali', role: 'student', locale: 'ru' })
    const setCookie = res.headers.get('set-cookie') ?? ''
    expect(setCookie).toContain(`${SESSION_COOKIE}=`)
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/Secure/i)
    expect(setCookie).toMatch(/SameSite=Lax/i)

    const cookie = sessionCookie(res)
    expect((await me(cookie)).user).toMatchObject({ firstName: 'Ali', role: 'student' })
    expect((await me()).user).toBeNull()
    expect((await me(`${SESSION_COOKIE}=soxta-token`)).user).toBeNull()
    // Sessiya tokeni bazada faqat xesh ko'rinishida
    const row = await db.prepare(`SELECT token_hash FROM sessions`).first<{ token_hash: string }>()
    expect(row!.token_hash).toBe(await sha256(cookie.split('=')[1]))

    // Kod bir marta ishlaydi
    expect(await json(await post('/auth/telegram/verify', { requestId: start.requestId, code }))).toEqual({ error: 'expired' })

    expect((await post('/auth/logout', {}, { cookie })).status).toBe(200)
    expect((await me(cookie)).user).toBeNull()
    expect(await db.prepare(`SELECT COUNT(*) AS n FROM sessions`).first()).toEqual({ n: 0 })
  })

  it('noto\'g\'ri kod: qolgan urinishlar aytiladi, 5 tadan keyin to\'g\'ri kod ham o\'tmaydi', async () => {
    const start = await begin()
    const code = (await startInBot(start.requestId))!
    for (let left = MAX_ATTEMPTS - 1; left >= 0; left--) {
      const res = await post('/auth/telegram/verify', { requestId: start.requestId, code: wrong(code) })
      expect(res.status).toBe(400)
      expect(await json(res)).toEqual({ error: 'wrong_code', attemptsLeft: left })
    }
    const locked = await post('/auth/telegram/verify', { requestId: start.requestId, code })
    expect(locked.status).toBe(429)
    expect(await json(locked)).toEqual({ error: 'too_many_attempts' })
    expect(await db.prepare(`SELECT COUNT(*) AS n FROM sessions`).first()).toEqual({ n: 0 })
  })

  it('yaroqsiz kiritish, muddati o\'tgan va boshqa so\'rovning kodi rad etiladi', async () => {
    const a = await begin()
    const b = await begin()
    const codeA = (await startInBot(a.requestId, 555))!
    await startInBot(b.requestId, 556, 'Vali')
    for (const body of [{}, { requestId: a.requestId }, { requestId: a.requestId, code: '12345' }, { requestId: a.requestId, code: 'abcdef' }, { requestId: '../x', code: codeA }, { requestId: 12345, code: codeA }]) {
      const res = await post('/auth/telegram/verify', body)
      expect([res.status, await json(res)], JSON.stringify(body)).toEqual([400, { error: 'invalid_input' }])
    }
    // A so'rovining kodi B so'roviga to'g'ri kelmaydi
    expect((await json<{ error: string }>(await post('/auth/telegram/verify', { requestId: b.requestId, code: codeA }))).error).toBe('wrong_code')
    expect(await json(await post('/auth/telegram/verify', { requestId: 'mavjud-emas-1234567890', code: codeA }))).toEqual({ error: 'expired' })
    await db.prepare(`UPDATE login_requests SET expires_at = ?2 WHERE id = ?1`).bind(a.requestId, LONG_AGO).run()
    expect(await json(await post('/auth/telegram/verify', { requestId: a.requestId, code: codeA }))).toEqual({ error: 'expired' })
    expect(await db.prepare(`SELECT COUNT(*) AS n FROM sessions`).first()).toEqual({ n: 0 })
  })

  it('bloklangan foydalanuvchi kira olmaydi; ro\'yxatdagi Telegram ID kirganda admin bo\'ladi', async () => {
    const start = await begin()
    const code = (await startInBot(start.requestId, 555))!
    await db.prepare(`UPDATE users SET is_blocked = 1 WHERE telegram_id = 555`).run()
    const blocked = await post('/auth/telegram/verify', { requestId: start.requestId, code })
    expect(blocked.status).toBe(403)
    expect(await json(blocked)).toEqual({ error: 'blocked' })
    expect(blocked.headers.get('set-cookie')).toBeNull()

    const adminStart = await begin()
    const adminCode = (await startInBot(adminStart.requestId, 778, 'Rahbar'))!
    const res = await post('/auth/telegram/verify', { requestId: adminStart.requestId, code: adminCode })
    expect((await json<{ user: { role: string } }>(res)).user.role).toBe('admin')
    expect((await me(sessionCookie(res))).user).toMatchObject({ firstName: 'Rahbar', role: 'admin' })
    // Admin bloklansa, sessiyasi ham ishlamay qoladi
    await db.prepare(`UPDATE users SET is_blocked = 1 WHERE telegram_id = 778`).run()
    expect((await me(sessionCookie(res))).user).toBeNull()
  })

  it('kirish muddati rolga bog\'liq: admin 12, o\'qituvchi 6, o\'quvchi 3 soat', async () => {
    expect(SESSION_HOURS).toEqual({ admin: 12, teacher: 6, student: 3 })
    const HOUR = 3_600_000
    const people = [
      { telegramId: 778, role: 'admin', hours: 12 },
      { telegramId: 601, role: 'teacher', hours: 6 },
      { telegramId: 602, role: 'student', hours: 3 },
    ] as const
    for (const p of people) {
      const start = await begin()
      const code = (await startInBot(start.requestId, p.telegramId, 'Sinov'))!
      await db.prepare(`UPDATE users SET role = ?2 WHERE telegram_id = ?1`).bind(p.telegramId, p.role).run()
      const before = Date.now()
      const res = await post('/auth/telegram/verify', { requestId: start.requestId, code })
      const cookie = sessionCookie(res)
      // Brauzerdagi cookie ham, bazadagi yozuv ham shu muddatga beriladi
      const until = Date.parse(/expires=([^;]+)/i.exec(res.headers.get('set-cookie') ?? '')![1])
      expect(Math.abs(until - before - p.hours * HOUR), p.role).toBeLessThan(60_000)
      const setAge = async (minutes: number) => db.prepare(`UPDATE sessions SET created_at = datetime('now', ?2) WHERE token_hash = ?1`).bind(await sha256(cookie.split('=')[1]), `-${minutes} minutes`).run()
      await setAge(p.hours * 60 - 5)
      expect((await me(cookie)).user, p.role).toMatchObject({ role: p.role })
      await setAge(p.hours * 60 + 5)
      expect((await me(cookie)).user, p.role).toBeNull()
    }
  })

  it('30 kunlik qilib ochilgan eski sessiya ham yangi muddatga tushadi, tozalash uni o\'chiradi', async () => {
    const start = await begin()
    const cookie = sessionCookie(await post('/auth/telegram/verify', { requestId: start.requestId, code: (await startInBot(start.requestId))! }))
    await db.prepare(`UPDATE sessions SET created_at = datetime('now', '-3 days'), expires_at = ?1`).bind(new Date(Date.now() + 27 * 86_400_000).toISOString()).run()
    expect((await me(cookie)).user).toBeNull()
    expect((await cleanup(env, new Date(), true))!.sessions).toBe(1)
    expect(await db.prepare(`SELECT COUNT(*) AS n FROM sessions`).first()).toEqual({ n: 0 })
  })

  it('muddati o\'tgan sessiya foydalanuvchini tanimaydi', async () => {
    const start = await begin()
    const code = (await startInBot(start.requestId))!
    const cookie = sessionCookie(await post('/auth/telegram/verify', { requestId: start.requestId, code }))
    expect((await me(cookie)).user).not.toBeNull()
    await db.prepare(`UPDATE sessions SET expires_at = ?1`).bind(LONG_AGO).run()
    expect((await me(cookie)).user).toBeNull()
  })
})
