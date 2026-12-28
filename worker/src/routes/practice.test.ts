import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Hono } from 'hono'
import type { Env } from '../env'
import type { AppEnv, SessionUser } from '../lib/session'
import { deleteAccount } from '../lib/account'
import { cleanup } from '../cleanup'
import { createTestD1 } from '../testing/d1'
import { courseProgress } from '../lib/progress'
import { loadNotifications } from '../lib/notifications'
import { adminContent } from './adminContent'
import { calendar } from './calendar'
import { certificates } from './certificates'
import { courses } from './courses'
import { dashboard } from './dashboard'
import { labs } from './labs'
import { practice } from './practice'
import { teach } from './teach'

const probe = await createTestD1()
const LONG_AGO = '2020-01-01T00:00:00.000Z'
const STEPS = [
  { kind: 'meet', items: ['ş şahar quş'] },
  { kind: 'gap', items: ['şahar', 'quş', 'boş', 'toş'] },
  { kind: 'text', items: ['quş uçdi'] },
]
const PRACTICE = JSON.stringify({ v: 1, alphabet: 'uz-new', steps: STEPS })
/** To'liq to'g'ri natija; harflar: ş 6/6 */
const GOOD = { ok: [4, 8], typingSeconds: 10, seconds: 30, letters: { ş: [6, 6], q: [2, 2] } }

describe.skipIf(!probe)('Mashq darslari', () => {
  let db: D1Database
  let env: Env
  let current: SessionUser | null
  const app = new Hono<AppEnv>()
    .use('*', async (c, next) => {
      c.set('user', current)
      await next()
    })
    .route('/labs', labs)
    .route('/practice', practice)
    .route('/dashboard', dashboard)
    .route('/certificates', certificates)
    .route('/courses', courses)
    .route('/calendar', calendar)
    .route('/admin', adminContent)
    .route('/teach', teach)
  const ctx = { waitUntil: () => {}, passThroughOnException: () => {} } as unknown as ExecutionContext
  const call = async <T = Record<string, unknown>>(method: string, path: string, body?: unknown) => {
    // O'quvchi testni avval boshlaydi (vaqt shundan hisoblanadi), keyin javob yuboradi
    if (method === 'POST' && path.endsWith('/test')) await call('POST', `${path}/start`)
    const res = await app.request(`https://zinnuraxon.uz${path}`, { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }, env, ctx)
    return { status: res.status, json: (await res.json()) as T }
  }
  const run = (sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).run()
  const one = <T = Record<string, unknown>>(sql: string, ...p: unknown[]) => db.prepare(sql).bind(...p).first<T>()
  const as = (id: number, role: SessionUser['role']): SessionUser => ({ id, telegramId: 1000 + id, firstName: 'Ali', lastName: null, username: null, role, locale: 'uz' })
  const STUDENT = as(1, 'student')
  const ADMIN = as(7, 'admin')
  const TEACHER = as(9, 'teacher')
  const opened = (labId: number, userId = 1) =>
    run(`INSERT INTO lab_progress (user_id, lab_id, opened_at) VALUES (?1, ?2, ?3) ON CONFLICT (user_id, lab_id) DO UPDATE SET opened_at = excluded.opened_at`, userId, labId, LONG_AGO)
  /** Darslar ketma-ket ochiladi: keyingi darsni sinash uchun oldingilari o'tilgan deb yoziladi */
  const passed = (...labIds: number[]) =>
    Promise.all(labIds.map((id) => run(`INSERT OR REPLACE INTO lab_progress (user_id, lab_id, video_done_at, practice_done_at, test_passed_at) VALUES (1, ?1, '2026-01-01', '2026-01-01', '2026-01-01')`, id)))
  const revOf = async (labId: number) => (await call<{ practiceRev: string }>('GET', `/labs/${labId}`)).json.practiceRev
  const submit = async (labId: number, body: Record<string, unknown> = GOOD) => {
    const rev = await revOf(labId)
    await opened(labId)
    return call<{ accuracy: number; wpm: number; passed: boolean; gained: number; error?: string }>('POST', `/labs/${labId}/practice`, { rev, ...body })
  }

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db } as unknown as Env
    await run(`INSERT INTO users (id, telegram_id, first_name, role, locale) VALUES (1, 1001, 'Ali', 'student', 'uz'), (7, 1007, 'Admin', 'admin', 'uz'), (9, 1009, 'Ustoz', 'teacher', 'uz')`)
    await run(`INSERT INTO courses (id, slug, title_uz, is_published, teacher_id, price) VALUES (10, 'alifbo', 'Yangi alifbo', 1, 9, NULL), (12, 'pullik', 'Pullik', 1, 9, 50000)`)
    // 101: faqat mashq; 102: mashq va test; 103: faqat video; 104: e'lon qilinmagan mashq; 120: pullik kurs mashqi
    await run(
      `INSERT INTO labs (id, course_id, title_uz, is_published, sort_order, youtube_id, practice_json) VALUES
        (101, 10, 'Mashq', 1, 1, NULL, ?1), (102, 10, 'Mashq va test', 1, 2, NULL, ?1), (103, 10, 'Video', 1, 3, 'abcdefghijk', NULL), (104, 10, 'Qoralama', 0, 4, NULL, ?1), (120, 12, 'Yopiq', 1, 1, NULL, ?1)`,
      PRACTICE,
    )
    await run(`INSERT INTO lab_questions (id, lab_id, prompt_uz, options_json, correct_index) VALUES (1, 102, 'Savol', '["a","b"]', 0)`)
    await run(`INSERT INTO enrollments (user_id, course_id, created_at) VALUES (1, 10, '2026-01-01 00:00:00')`)
    current = STUDENT
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('dars mashqni, uning belgisini va holatini qaytaradi', async () => {
    const r = await call<{ practice: { steps: unknown[] }; practiceRev: string; progress: Record<string, unknown> }>('GET', '/labs/101')
    expect(r.json.practice.steps).toHaveLength(3)
    expect(r.json.practiceRev).toBeTruthy()
    expect(r.json.progress).toMatchObject({ practice: false, practiceBest: null, practiceAttempts: 0 })
    await passed(101, 102)
    expect((await call('GET', '/labs/103')).json).toMatchObject({ practice: null, practiceRev: null })
  })

  it('natija bir marta yoziladi, XP bir marta beriladi, eng yaxshi aniqlik qoladi', async () => {
    const a = await submit(101)
    expect(a).toMatchObject({ status: 200, json: { accuracy: 100, passed: true, gained: 30 } })
    const b = await submit(101, { ...GOOD, ok: [3, 8] })
    expect(b.json).toMatchObject({ accuracy: 88, passed: true, gained: 0 })
    expect(await one(`SELECT practice_best, practice_attempts, practice_done_at IS NOT NULL AS done FROM lab_progress WHERE lab_id = 101`)).toEqual({ practice_best: 100, practice_attempts: 2, done: 1 })
    expect(await one(`SELECT COUNT(*) AS n FROM practice_results WHERE user_id = 1 AND lab_id = 101`)).toEqual({ n: 2 })
    expect(await one(`SELECT SUM(points) AS xp FROM points_ledger`)).toEqual({ xp: 30 })
  })

  it('o\'tish balidan past natija saqlanadi, lekin dars bajarilmaydi', async () => {
    const r = await submit(101, { ...GOOD, ok: [1, 4] })
    expect(r.json).toMatchObject({ accuracy: 38, passed: false, gained: 0 })
    expect(await one(`SELECT practice_done_at, practice_best FROM lab_progress WHERE lab_id = 101`)).toEqual({ practice_done_at: null, practice_best: 38 })
  })

  it('soxta, eskirgan va juda tez natija qabul qilinmaydi', async () => {
    const rev = await revOf(101)
    // Dars hozir ochildi, natija esa 30 soniyalik: bunday tez bajarib bo'lmaydi
    expect(await call('POST', '/labs/101/practice', { rev, ...GOOD })).toMatchObject({ status: 400, json: { error: 'practice_result_invalid' } })
    expect((await submit(101, { ...GOOD, ok: [9, 8] })).json.error).toBe('practice_result_invalid')
    expect((await submit(101, { ...GOOD, typingSeconds: 0 })).json.error).toBe('practice_result_invalid')
    expect(await call('POST', '/labs/101/practice', { ...GOOD, rev: 'eski' })).toMatchObject({ status: 409, json: { error: 'practice_changed' } })
    await passed(101, 102)
    expect(await call('POST', '/labs/103/practice', GOOD)).toMatchObject({ status: 400, json: { error: 'no_practice' } })
    expect(await one(`SELECT COUNT(*) AS n FROM practice_results`)).toEqual({ n: 0 })
    expect(await one(`SELECT COUNT(*) AS n FROM points_ledger`)).toEqual({ n: 0 })
  })

  it('kirish qoidalari boshqa bosqichlar bilan bir xil', async () => {
    expect((await call('POST', '/labs/104/practice', GOOD)).status).toBe(404)
    expect((await call('POST', '/labs/120/practice', GOOD)).status).toBe(402)
    current = null
    expect((await call('POST', '/labs/101/practice', GOOD)).status).toBe(401)
    expect((await call('GET', '/practice/weak')).status).toBe(401)
  })

  it('muallif sinovida natija yozilmaydi', async () => {
    current = TEACHER
    const rev = await revOf(104)
    expect(await call('POST', '/labs/104/practice', { rev, ...GOOD })).toMatchObject({ status: 200, json: { accuracy: 100, passed: true, gained: 0, trial: true } })
    expect(await one(`SELECT COUNT(*) AS n FROM practice_results`)).toEqual({ n: 0 })
    expect(await one(`SELECT COUNT(*) AS n FROM lab_progress`)).toEqual({ n: 0 })
  })

  it('o\'zlashtirish va sertifikat: mashqli dars hisobga kiradi, ikki qismli darsda ikkalasi kerak', async () => {
    expect(await courseProgress(db, 1, 10)).toEqual({ total: 2, done: 0, avg: null, finished: false })
    await submit(101, { ...GOOD, ok: [3, 8] })
    expect(await courseProgress(db, 1, 10)).toMatchObject({ total: 2, done: 1, avg: 88 })
    await submit(102)
    expect(await courseProgress(db, 1, 10)).toMatchObject({ done: 1, finished: false })
    expect((await call('POST', '/certificates', { courseId: 10, fullName: 'Ali Valiyev' })).json).toMatchObject({ error: 'not_eligible', done: 1 })
    expect((await call('POST', '/labs/102/test', { answers: { 1: 0 } })).json).toMatchObject({ passed: true })
    expect(await courseProgress(db, 1, 10)).toEqual({ total: 2, done: 2, avg: 94, finished: true })
    expect((await call('POST', '/certificates', { courseId: 10, fullName: 'Ali Valiyev' })).status).toBe(201)
  })

  it('kurs sahifasi, kabinet va o\'qituvchi hisobotida mashq ko\'rinadi', async () => {
    await submit(101)
    const course = await call<{ labs: { id: number; hasPractice: boolean; progress: Record<string, unknown> }[] }>('GET', '/courses/alifbo')
    expect(course.json.labs.map((l) => [l.id, l.hasPractice, l.progress.practice, l.progress.practiceBest])).toEqual([
      [101, true, true, 100],
      [102, true, false, null],
      [103, false, false, null],
    ])
    const dash = await call<{ labsPassed: number; courses: { total: number; done: number }[]; practice: Record<string, unknown> }>('GET', '/dashboard')
    expect(dash.json.labsPassed).toBe(1)
    expect(dash.json.courses[0]).toMatchObject({ total: 2, done: 1 })
    expect(dash.json.practice).toMatchObject({ results: 1, accuracy: 100, wpm: 10, weak: [] })
    current = TEACHER
    const st = await call<{ course: { tests: number }; data: Record<string, unknown>[] }>('GET', '/teach/courses/10/students')
    expect(st.json.course.tests).toBe(2)
    expect(st.json.data[0]).toMatchObject({ started: 1, passed: 1, avg_score: 100 })
  })

  it('muddat bildirishnomasi va kalendar: bajarilgan mashq eslatilmaydi', async () => {
    const now = Date.now()
    await run(`UPDATE labs SET due_at = ?1 WHERE id IN (101, 102)`, new Date(now + 86_400_000).toISOString())
    const due = async () => (await loadNotifications(db, STUDENT, 'uz')).items.filter((n) => n.kind === 'deadline').map((n) => n.id).sort()
    expect(await due()).toEqual(['deadline:101', 'deadline:102'])
    await submit(101)
    expect(await due()).toEqual(['deadline:102'])
    const day = (n: number) => new Date(now + n * 86_400_000).toISOString().slice(0, 10)
    const cal = await call<{ deadlines: { labId: number; done: boolean }[] }>('GET', `/calendar?from=${day(-1)}&to=${day(3)}`)
    expect(cal.json.deadlines.map((d) => [d.labId, d.done])).toEqual([
      [101, true],
      [102, false],
    ])
  })

  it('admin statistikasi: mashq bilan bajarilgan dars sanaladi', async () => {
    await submit(101)
    await submit(102)
    current = ADMIN
    const d = await call<{ platform: { labsPassed30: number } }>('GET', '/dashboard')
    expect(d.json.platform.labsPassed30).toBe(1)
    const today = new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10)
    const cal = await call<{ daily: Record<string, { labsPassed?: number }> }>('GET', `/calendar?from=${today}&to=${today}`)
    expect(cal.json.daily[today].labsPassed).toBe(1)
  })

  it('zaif harflar mashqi: o\'z xatolaridan tuziladi, ball va dars holatiga tegmaydi', async () => {
    expect((await call('GET', '/practice/weak')).json).toMatchObject({ results: 0, practice: null })
    await submit(101, { ...GOOD, ok: [2, 8], letters: { ş: [3, 6], q: [6, 6] } })
    const w = await call<{ weak: { letter: string; accuracy: number }[]; practice: { steps: { items: string[] }[] }; rev: string }>('GET', '/practice/weak')
    expect(w.json.weak).toEqual([{ letter: 'ş', accuracy: 50, count: 6 }])
    expect(w.json.practice.steps[0].items.join(' ')).toContain('şahar')
    const n = w.json.practice.steps[0].items.reduce((s, i) => s + [...i].length, 0)
    const r = await call('POST', '/practice/weak', { practice: w.json.practice, rev: w.json.rev, ok: [n], typingSeconds: 20, seconds: 21, letters: { ş: [4, 4] } })
    expect(r).toMatchObject({ status: 200, json: { accuracy: 100, gained: 0 } })
    expect(await one(`SELECT COUNT(*) AS n FROM practice_results WHERE lab_id IS NULL`)).toEqual({ n: 1 })
    expect(await one(`SELECT practice_attempts AS n FROM lab_progress WHERE lab_id = 101`)).toEqual({ n: 1 })
    expect((await call('POST', '/practice/weak', { ok: [1] })).status).toBe(400)
  })

  it('tillar alohida hisoblanadi: ruscha xato o\'zbekcha zaif harflarga qo\'shilmaydi', async () => {
    await submit(101, { ...GOOD, letters: { ş: [3, 6] } })
    await run(`INSERT INTO labs (id, course_id, title_uz, is_published, sort_order, practice_json) VALUES (105, 10, 'Ruscha', 1, 5, ?1)`, JSON.stringify({ v: 1, alphabet: 'ru', steps: [{ kind: 'text', items: ['жук жил', 'уж жив'] }] }))
    await passed(102, 103)
    const r = await submit(105, { ok: [10], typingSeconds: 10, seconds: 20, letters: { ж: [1, 5], ş: [0, 9] } })
    expect(r.json).toMatchObject({ passed: true })
    type Weak = { lang: string; languages: string[]; results: number; weak: { letter: string }[]; practice: { alphabet: string } | null }
    const last = (await call<Weak>('GET', '/practice/weak')).json
    expect(last).toMatchObject({ lang: 'ru', languages: ['ru', 'uz-new'], results: 1, practice: { alphabet: 'ru' } })
    expect(last.weak.map((w) => w.letter)).toEqual(['ж'])
    const uz = (await call<Weak>('GET', '/practice/weak?alphabet=uz-new')).json
    expect(uz).toMatchObject({ lang: 'uz-new', results: 1, practice: { alphabet: 'uz-new' } })
    expect(uz.weak.map((w) => w.letter)).toEqual(['ş'])
    expect((await call<Weak>('GET', '/practice/weak?alphabet=en')).json).toMatchObject({ lang: 'en', results: 0, practice: null })
    expect((await call<{ practice: Weak }>('GET', '/dashboard')).json.practice).toMatchObject({ lang: 'ru', results: 1 })
  })

  it('muharrir: saqlash, qisman tahrir, olib tashlash va xato joyi', async () => {
    current = ADMIN
    const base = { title_uz: 'Yangi dars', course_id: 10, questions: [], is_published: true }
    expect((await call('POST', '/admin/labs', base)).json).toMatchObject({ error: 'lab_empty' })
    const made = await call<{ data: { id: number } }>('POST', '/admin/labs', { ...base, practice: { steps: STEPS } })
    expect(made.status).toBe(201)
    const id = made.json.data.id
    const saved = async () => (await call<{ lab: { practice: { steps: unknown[] } | null } }>('GET', `/admin/labs/${id}`)).json.lab.practice
    expect((await saved())?.steps).toEqual(STEPS)
    // practice yuborilmasa mashq saqlanib qoladi
    expect((await call('PUT', `/admin/labs/${id}`, { ...base, title_uz: 'Boshqa nom' })).status).toBe(200)
    expect((await saved())?.steps).toEqual(STEPS)
    expect(await call('PUT', `/admin/labs/${id}`, { ...base, practice: { steps: [{ kind: 'gap', items: ['quş', 'kitob'] }] } })).toMatchObject({ status: 400, json: { error: 'practice_invalid', reason: 'no_new_letter', step: 0, item: 1 } })
    // Yagona mazmuni mashq bo'lgan darsdan mashqni olib, e'londa qoldirib bo'lmaydi
    expect((await call('PUT', `/admin/labs/${id}`, { ...base, practice: null })).json).toMatchObject({ error: 'lab_empty' })
    expect((await call('PUT', `/admin/labs/${id}`, { ...base, is_published: false, practice: null })).status).toBe(200)
    expect(await saved()).toBeNull()
  })

  it('o\'qituvchi ham o\'z kursiga mashq qo\'shadi', async () => {
    current = TEACHER
    const r = await call<{ data: { id: number; pending: boolean } }>('POST', '/teach/labs', { title_uz: 'Ustoz mashqi', course_id: 10, is_published: true, questions: [], practice: { steps: STEPS } })
    expect(r).toMatchObject({ status: 201, json: { data: { pending: true } } })
    const list = await call<{ data: { id: number; has_practice: number }[] }>('GET', '/teach/labs')
    expect(list.json.data.find((l) => l.id === r.json.data.id)?.has_practice).toBe(1)
  })

  it('hisob o\'chirilganda va muddati o\'tganda natijalar tozalanadi, dars o\'chsa harf hisobi qoladi', async () => {
    await submit(101)
    await run(`DELETE FROM labs WHERE id = 101`)
    expect(await one(`SELECT lab_id FROM practice_results`)).toEqual({ lab_id: null })
    await run(`INSERT INTO practice_results (user_id, accuracy, seconds, letters_json, created_at) VALUES (1, 90, 60, '{}', '2020-01-01 00:00:00')`)
    expect(await cleanup(env, new Date(), true)).toMatchObject({ practice: 1 })
    await run(`INSERT INTO course_payments (user_id, course_id, course_title, amount) VALUES (1, 12, 'Pullik', 50000)`)
    expect(await deleteAccount(db, 1)).toBe('anonymized')
    expect(await one(`SELECT COUNT(*) AS n FROM practice_results`)).toEqual({ n: 0 })
  })
})
