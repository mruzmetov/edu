import { beforeEach, describe, expect, it } from 'vitest'
import type { Env } from './env'
import { BUDGET, CHANNEL_USER_ID, channelFor, eventMessage, sendReminders, type SendResult } from './reminders'
import { createTestD1 } from './testing/d1'

const NOW = new Date('2026-03-10T08:00:00.000Z')
const inHours = (h: number) => new Date(NOW.getTime() + h * 3_600_000).toISOString()

const probe = await createTestD1()

describe('eslatma matni', () => {
  const e = { id: 1, title: 'Python <1>', kind: 'live', starts_at: '2026-03-10T10:00:00.000Z', location_url: null, audience: 'all', course_id: null }
  it('foydalanuvchi tilida va HTML xavfsiz', () => {
    expect(eventMessage(e, 'uz')).toContain('Jonli dars: <b>Python &lt;1&gt;</b>')
    expect(eventMessage(e, 'ru')).toContain('Живое занятие')
  })
  it("shaxsiy xabarda /stop izohi bor, kanal postida yo'q", () => {
    expect(eventMessage(e, 'uz')).toContain('/stop')
    expect(eventMessage(e, 'uz', false)).not.toContain('/stop')
  })
  it('kanalga faqat «Hamma uchun» tadbir va kanal sozlangan bo\'lsa ketadi', () => {
    expect(channelFor('all', '-1001234567890')).toBe('-1001234567890')
    expect(channelFor('all', ' ')).toBeNull()
    expect(channelFor('all', undefined)).toBeNull()
    expect(channelFor('students', '-1001234567890')).toBeNull()
  })
})

describe.skipIf(!probe)('sendReminders (haqiqiy sxemada)', () => {
  let db: D1Database
  let env: Env
  let outbox: { chat: number | string; text: string }[]
  let answer: (chat: number | string) => SendResult

  const sender = async (chat: number | string, text: string) => {
    outbox.push({ chat, text })
    return answer(chat)
  }
  const run = () => sendReminders(env, sender, NOW)
  const addUser = async (tg: number, extra: Partial<{ role: string; locale: string; is_blocked: number; reminders_off: number }> = {}) => {
    const r = await db
      .prepare(`INSERT INTO users (telegram_id, first_name, role, locale, is_blocked, reminders_off) VALUES (?1, 'U', ?2, ?3, ?4, ?5)`)
      .bind(tg, extra.role ?? 'student', extra.locale ?? 'uz', extra.is_blocked ?? 0, extra.reminders_off ?? 0)
      .run()
    return r.meta.last_row_id as number
  }
  const addEvent = (title: string, startsAt: string, audience = 'all', courseId: number | null = null) =>
    db.prepare(`INSERT INTO events (title, starts_at, audience, course_id, kind) VALUES (?1, ?2, ?3, ?4, 'live')`).bind(title, startsAt, audience, courseId).run()

  beforeEach(async () => {
    db = (await createTestD1())!
    env = { DB: db, TELEGRAM_BOT_TOKEN: 'test' } as unknown as Env
    outbox = []
    answer = () => 'ok'
  })

  it("/stop yozgan va bloklangan foydalanuvchiga yubormaydi, qolganlarga o'z tilida yuboradi", async () => {
    await addUser(101)
    await addUser(102, { locale: 'ru' })
    await addUser(103, { reminders_off: 1 })
    await addUser(104, { is_blocked: 1 })
    await addEvent('Jonli dars', inHours(2))
    expect(await run()).toBe(2)
    expect(outbox.map((m) => m.chat).sort()).toEqual([101, 102])
    expect(outbox.find((m) => m.chat === 102)!.text).toContain('Живое занятие')
  })

  it('ikkinchi marta ishga tushganda takrorlamaydi', async () => {
    await addUser(101)
    await addEvent('Jonli dars', inHours(2))
    await run()
    outbox = []
    expect(await run()).toBe(0)
  })

  it("oynadan tashqaridagi tadbir (4 soatdan keyin) hali yuborilmaydi", async () => {
    await addUser(101)
    await addEvent('Keyinroq', inHours(4))
    expect(await run()).toBe(0)
  })

  it('bir martada ko\'pi bilan BUDGET ta xabar, qolgani keyingi safar', async () => {
    for (let i = 0; i < BUDGET + 5; i++) await addUser(1000 + i)
    await addEvent('Katta dars', inHours(1))
    expect(await run()).toBe(BUDGET)
    outbox = []
    expect(await run()).toBe(5)
  })

  it('Telegram cheklovi (429) bo\'lsa to\'xtaydi va keyin qayta urinadi', async () => {
    await addUser(101)
    await addUser(102)
    await addEvent('Dars', inHours(1))
    answer = () => 'limit'
    expect(await run()).toBe(1)
    answer = () => 'ok'
    outbox = []
    expect(await run()).toBe(2)
  })

  it('bot bloklangan (gone) foydalanuvchiga qayta urinmaydi', async () => {
    await addUser(101)
    await addEvent('Dars', inHours(1))
    answer = () => 'gone'
    await run()
    answer = () => 'ok'
    outbox = []
    expect(await run()).toBe(0)
  })

  it('kanal sozlangan bo\'lsa «Hamma uchun» tadbir kanalga bitta post, shaxsiy xabarsiz', async () => {
    env.TELEGRAM_CHANNEL_ID = '-1001234567890'
    await addUser(101)
    await addUser(102)
    await addEvent('E\'lon', inHours(1))
    expect(await run()).toBe(1)
    expect(outbox[0].chat).toBe('-1001234567890')
    const log = await db.prepare(`SELECT user_id FROM reminder_log`).all<{ user_id: number }>()
    expect(log.results.map((r) => r.user_id)).toEqual([CHANNEL_USER_ID])
    outbox = []
    expect(await run()).toBe(0)
  })

  it('kurs tadbiri faqat kursga yozilganlar va kurs o\'qituvchisiga', async () => {
    const teacher = await addUser(201, { role: 'teacher' })
    const s1 = await addUser(202)
    await addUser(203)
    const course = await db.prepare(`INSERT INTO courses (slug, title_uz, teacher_id) VALUES ('py', 'Python', ?1)`).bind(teacher).run()
    const courseId = course.meta.last_row_id as number
    await db.prepare(`INSERT INTO enrollments (user_id, course_id) VALUES (?1, ?2)`).bind(s1, courseId).run()
    await addEvent('Kurs darsi', inHours(1), 'course', courseId)
    await run()
    expect(outbox.map((m) => m.chat).sort()).toEqual([201, 202])
  })

  it("laboratoriya muddati: kursga yozilgan va testni topshirmaganlarga, foydalanuvchi tilida", async () => {
    const a = await addUser(301)
    const b = await addUser(302, { locale: 'ru' })
    const done = await addUser(303)
    await addUser(304) // kursga yozilmagan
    const course = await db.prepare(`INSERT INTO courses (slug, title_uz, title_ru) VALUES ('fz', 'Fizika', 'Физика')`).run()
    const courseId = course.meta.last_row_id as number
    for (const u of [a, b, done]) await db.prepare(`INSERT INTO enrollments (user_id, course_id) VALUES (?1, ?2)`).bind(u, courseId).run()
    const lab = await db
      .prepare(`INSERT INTO labs (course_id, title_uz, title_ru, is_published, due_at) VALUES (?1, 'Tebranish', 'Колебания', 1, ?2)`)
      .bind(courseId, inHours(20))
      .run()
    await db.prepare(`INSERT INTO lab_progress (user_id, lab_id, test_passed_at) VALUES (?1, ?2, ?3)`).bind(done, lab.meta.last_row_id, NOW.toISOString()).run()
    await run()
    expect(outbox.map((m) => m.chat).sort()).toEqual([301, 302])
    expect(outbox.find((m) => m.chat === 302)!.text).toContain('Колебания')
    expect(outbox.find((m) => m.chat === 301)!.text).toContain('Fizika')
  })

  it('nashr qilinmagan laboratoriya uchun eslatma yo\'q', async () => {
    const a = await addUser(301)
    const course = await db.prepare(`INSERT INTO courses (slug, title_uz) VALUES ('fz', 'Fizika')`).run()
    await db.prepare(`INSERT INTO enrollments (user_id, course_id) VALUES (?1, ?2)`).bind(a, course.meta.last_row_id).run()
    await db.prepare(`INSERT INTO labs (course_id, title_uz, is_published, due_at) VALUES (?1, 'Qoralama', 0, ?2)`).bind(course.meta.last_row_id, inHours(5)).run()
    expect(await run()).toBe(0)
  })

  it("takrorlash eslatmasi: kechqurun, testi topshirilgan va bugun kirmaganlarga, kuniga bir marta", async () => {
    const evening = new Date('2026-03-10T14:30:00.000Z') // Toshkent 19:30
    const a = await addUser(401)
    const active = await addUser(402)
    const off = await addUser(403, { reminders_off: 1 })
    const notPassed = await addUser(404)
    const course = await db.prepare(`INSERT INTO courses (slug, title_uz) VALUES ('fz', 'Fizika')`).run()
    const lab = await db.prepare(`INSERT INTO labs (course_id, title_uz, is_published) VALUES (?1, 'Tebranish', 1)`).bind(course.meta.last_row_id).run()
    const labId = lab.meta.last_row_id as number
    const q = await db.prepare(`INSERT INTO lab_questions (lab_id, prompt_uz, options_json, correct_index) VALUES (?1, '?', '["a","b"]', 0)`).bind(labId).run()
    for (const u of [a, active, off, notPassed]) {
      await db.prepare(`INSERT INTO review_items (user_id, question_id, lab_id, box, due_day) VALUES (?1, ?2, ?3, 1, '2026-03-10')`).bind(u, q.meta.last_row_id, labId).run()
      if (u !== notPassed) await db.prepare(`INSERT INTO lab_progress (user_id, lab_id, test_passed_at) VALUES (?1, ?2, '2026-03-09')`).bind(u, labId).run()
    }
    await db.prepare(`INSERT INTO user_activity (user_id, day) VALUES (?1, '2026-03-10')`).bind(active).run()

    expect(await sendReminders(env, sender, new Date('2026-03-10T08:00:00.000Z'))).toBe(0) // Toshkent 13:00: hali erta
    await sendReminders(env, sender, evening)
    expect(outbox.map((m) => m.chat)).toEqual([401])
    expect(outbox[0].text).toContain('takrorlash')
    await sendReminders(env, sender, evening)
    expect(outbox).toHaveLength(1)
  })
})
