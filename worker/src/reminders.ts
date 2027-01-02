import type { Env } from './env'
import { escapeHtml, type BotLocale } from './lib/telegram'
import { tashkentDay } from './lib/gamification'
import { LAB_DONE } from './lib/progress'

/**
 * Cron (har 10 daqiqada): yaqinlashayotgan tadbirlar va laboratoriya muddatlari haqida Telegram eslatmasi.
 *
 * - Bepul tarifda bitta ishga tushishda 50 ta tashqi so'rov mumkin, shuning uchun bir martada 40 ta xabar;
 *   qolganlari keyingi ishga tushishda yuboriladi (reminder_log takrorlanishdan saqlaydi).
 *   10 daqiqalik cron bilan 3 soatlik oynada ~720 ta, 24 soatlikda ~5 700 ta xabar sig'adi.
 * - «Hamma uchun» tadbirlar TELEGRAM_CHANNEL_ID berilgan bo'lsa kanalga bitta post bo'lib chiqadi.
 * - Xabar foydalanuvchi tilida (users.locale); /stop yozganlar (reminders_off = 1) xabar olmaydi.
 * - Eslatma yuborilgandan keyin tadbir vaqti o'zgarsa (markEventMoved), eslatma olganlarga «vaqti o'zgardi» xabari boradi
 *   va yangi vaqt yaqinlashganda odatdagi eslatma qayta yuboriladi.
 */
export const BUDGET = 40
const TIMED_WINDOW_H = 3 // vaqtli tadbirlar: 3 soat oldin
const ALLDAY_WINDOW_H = 24 // butun kunlik tadbirlar va muddatlar: 24 soat oldin
const LAB_WINDOW_H = 24 // laboratoriya topshirish muddati: 24 soat oldin
/** reminder_log da kanal postlari shu user_id bilan yoziladi */
export const CHANNEL_USER_ID = 0

const KIND_LABEL: Record<BotLocale, Record<string, string>> = {
  uz: {
    live: '🔴 Jonli dars',
    consultation: '💬 Konsultatsiya',
    deadline: '⏰ Muddat',
    announcement: "📣 E'lon",
    event: '📅 Tadbir',
  },
  ru: {
    live: '🔴 Живое занятие',
    consultation: '💬 Консультация',
    deadline: '⏰ Срок',
    announcement: '📣 Объявление',
    event: '📅 Событие',
  },
}

const FOOTER: Record<BotLocale, string> = {
  uz: "\n\n<i>Eslatmalarni o'chirish: /stop</i>",
  ru: '\n\n<i>Отключить напоминания: /stop</i>',
}

const ALL_DAY: Record<BotLocale, string> = { uz: "kun bo'yi", ru: 'весь день' }

/** Kun bo'yi davom etadigan tadbirda soat ko'rsatilmaydi: u saqlangan vaqtning tasodifiy qismi, tadbir vaqti emas */
export function formatWhen(iso: string, locale: BotLocale, allDay = false): string {
  const tag = locale === 'ru' ? 'ru-RU' : 'uz-UZ'
  if (allDay) return `${new Date(iso).toLocaleDateString(tag, { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit' })}, ${ALL_DAY[locale]}`
  return new Date(iso).toLocaleString(tag, {
    timeZone: 'Asia/Tashkent',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export interface EventRow {
  id: number
  title: string
  kind: string
  starts_at: string
  /** 1 bo'lsa tadbir kun bo'yi davom etadi */
  all_day?: number | boolean | null
  location_url: string | null
  audience: string
  course_id: number | null
}

export interface LabRow {
  id: number
  course_id: number
  title_uz: string
  title_ru: string | null
  due_at: string
  course_uz: string
  course_ru: string | null
}

/** Tadbir eslatmasi. personal = shaxsiy xabar (kanal postida /stop izohi bo'lmaydi) */
export function eventMessage(e: EventRow, locale: BotLocale, personal = true): string {
  const label = KIND_LABEL[locale][e.kind] ?? KIND_LABEL[locale].event
  return (
    `${label}: <b>${escapeHtml(e.title)}</b>\n🕒 ${formatWhen(e.starts_at, locale, !!e.all_day)}` +
    (e.location_url ? `\n🔗 ${escapeHtml(e.location_url)}` : '') +
    (personal ? FOOTER[locale] : '')
  )
}

/** Eslatma yuborilgan tadbirning vaqti o'zgargani haqida xabar */
export function movedMessage(e: EventRow, locale: BotLocale, personal = true): string {
  const label = KIND_LABEL[locale][e.kind] ?? KIND_LABEL[locale].event
  const head = locale === 'ru' ? '🔄 Время изменилось' : "🔄 Vaqti o'zgardi"
  const when = locale === 'ru' ? 'Новое время' : 'Yangi vaqt'
  return (
    `${head}\n${label}: <b>${escapeHtml(e.title)}</b>\n🕒 ${when}: ${formatWhen(e.starts_at, locale, !!e.all_day)}` +
    (e.location_url ? `\n🔗 ${escapeHtml(e.location_url)}` : '') +
    (personal ? FOOTER[locale] : '')
  )
}

const eventRef = (id: number) => `event:${id}`
/** reminder_log da "vaqti o'zgardi" xabarini kutayotganlar shu ref bilan turadi; xabar yuborilgach yozuv o'chiriladi */
const movedRef = (id: number) => `moved:${id}`

/**
 * Tadbir vaqti o'zgarganda chaqiriladi. Eski vaqt haqida eslatma olganlarning yozuvi "kutilmoqda" holatiga o'tadi:
 * keyingi cron ularga «vaqti o'zgardi» deb yozadi, odatdagi eslatma esa yangi vaqt yaqinlashganda qayta yuboriladi.
 * Hali hech kim eslatma olmagan bo'lsa hech narsa o'zgarmaydi.
 */
export async function markEventMoved(db: D1Database, eventId: number): Promise<void> {
  // Avvalgi ko'chirishdan kutayotgan yozuvi bor foydalanuvchida UPDATE to'qnashadi: uning eski yozuvi shunchaki o'chiriladi
  await db.prepare(`UPDATE OR IGNORE reminder_log SET ref = ?2, sent_at = datetime('now') WHERE ref = ?1`).bind(eventRef(eventId), movedRef(eventId)).run()
  await db.prepare(`DELETE FROM reminder_log WHERE ref = ?1`).bind(eventRef(eventId)).run()
}

export function labMessage(l: LabRow, locale: BotLocale): string {
  const title = (locale === 'ru' && l.title_ru) || l.title_uz
  const course = (locale === 'ru' && l.course_ru) || l.course_uz
  const head = locale === 'ru' ? '⏰ Срок сдачи лабораторной' : '⏰ Laboratoriya topshirish muddati'
  const tail = locale === 'ru' ? 'Успейте пройти тест на сайте.' : "Saytda testni o'z vaqtida topshiring."
  return `${head}: <b>${escapeHtml(title)}</b>\n📚 ${escapeHtml(course)}\n🕒 ${formatWhen(l.due_at, locale)}\n\n${tail}${FOOTER[locale]}`
}

/** «Hamma uchun» tadbir kanal sozlangan bo'lsa kanalga ketadi, qolganlari shaxsiy xabar */
export function channelFor(audience: string, channelId: string | undefined): string | null {
  const ch = channelId?.trim()
  return audience === 'all' && ch ? ch : null
}

/** ok: yetkazildi; gone: bot bloklangan yoki chat yo'q (qayta urinilmaydi); retry: keyinroq; limit: Telegram cheklovi, bu safar to'xtaymiz */
export type SendResult = 'ok' | 'gone' | 'retry' | 'limit'
export type Sender = (chatId: number | string, text: string) => Promise<SendResult>

export function telegramSender(token: string): Sender {
  return async (chatId, text) => {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    }).catch(() => null)
    if (!res) return 'retry'
    if (res.ok) return 'ok'
    if (res.status === 429) return 'limit'
    if (res.status === 403 || res.status === 400) return 'gone'
    return 'retry'
  }
}

type Recipient = { id: number; telegram_id: number; locale: string }
const asLocale = (l: string): BotLocale => (l === 'ru' ? 'ru' : 'uz')

/** Shaxsiy xabar oladiganlar uchun umumiy shart */
const ACTIVE = `u.is_blocked = 0 AND u.reminders_off = 0 AND NOT EXISTS (SELECT 1 FROM reminder_log r WHERE r.user_id = u.id AND r.ref = ?1)`

const AUDIENCE_SQL: Record<string, string> = {
  all: `SELECT id, telegram_id, locale FROM users u WHERE 1 = 1`,
  students: `SELECT id, telegram_id, locale FROM users u WHERE role = 'student'`,
  teachers: `SELECT id, telegram_id, locale FROM users u WHERE role IN ('teacher', 'admin')`,
  course: `SELECT id, telegram_id, locale FROM users u WHERE (id IN (SELECT user_id FROM enrollments WHERE course_id = ?2) OR id = (SELECT teacher_id FROM courses WHERE id = ?2))`,
}

export async function sendReminders(env: Env, send?: Sender, now = new Date()): Promise<number> {
  if (!env.TELEGRAM_BOT_TOKEN && !send) return 0
  const deliver = send ?? telegramSender(env.TELEGRAM_BOT_TOKEN!)
  const db = env.DB
  const nowIso = now.toISOString()
  const at = (h: number) => new Date(now.getTime() + h * 3_600_000).toISOString()

  let sent = 0
  let stopped = false
  const logSent = (userId: number, ref: string) =>
    db.prepare(`INSERT OR IGNORE INTO reminder_log (user_id, ref) VALUES (?1, ?2)`).bind(userId, ref).run()

  /** Bitta xabar: natijaga qarab log yoziladi yoki bu safarga to'xtaladi */
  const push = async (userId: number, chatId: number | string, ref: string, text: string) => {
    const r = await deliver(chatId, text)
    sent++
    if (r === 'ok' || r === 'gone') await logSent(userId, ref)
    if (r === 'limit') stopped = true
  }

  // 0. Vaqti o'zgargan tadbirlar: eski vaqt haqida eslatma olganlarga yangi vaqt aytiladi
  const { results: movedRows } = await db
    .prepare(
      `SELECT r.user_id, r.ref, u.telegram_id, u.locale, u.is_blocked, u.reminders_off
       FROM reminder_log r LEFT JOIN users u ON u.id = r.user_id
       WHERE r.ref LIKE 'moved:%' ORDER BY r.sent_at, r.user_id LIMIT ?1`,
    )
    .bind(BUDGET)
    .all<{ user_id: number; ref: string; telegram_id: number | null; locale: string | null; is_blocked: number | null; reminders_off: number | null }>()
  const movedEvents = new Map<number, EventRow | null>()
  const forget = (userId: number, ref: string) => db.prepare(`DELETE FROM reminder_log WHERE user_id = ?1 AND ref = ?2`).bind(userId, ref).run()
  for (const m of movedRows) {
    if (sent >= BUDGET || stopped) break
    const eventId = Number(m.ref.slice('moved:'.length))
    if (!movedEvents.has(eventId)) {
      movedEvents.set(eventId, await db.prepare(`SELECT id, title, kind, starts_at, all_day, location_url, audience, course_id FROM events WHERE id = ?1`).bind(eventId).first<EventRow>())
    }
    const e = movedEvents.get(eventId)
    // Tadbir o'chirilgan yoki o'tib ketgan vaqtga ko'chirilgan: xabar kerak emas
    if (!e || e.starts_at < nowIso) {
      await forget(m.user_id, m.ref)
      continue
    }
    const channel = m.user_id === CHANNEL_USER_ID ? channelFor(e.audience, env.TELEGRAM_CHANNEL_ID) : null
    const personal = m.user_id !== CHANNEL_USER_ID && m.telegram_id != null && !m.is_blocked && !m.reminders_off
    if (!channel && !personal) {
      await forget(m.user_id, m.ref)
      continue
    }
    const r = await deliver(channel ?? m.telegram_id!, movedMessage(e, asLocale(m.locale ?? 'uz'), !channel))
    sent++
    if (r === 'limit') stopped = true
    if (r !== 'ok' && r !== 'gone') continue
    await forget(m.user_id, m.ref)
    // Yangi vaqt allaqachon eslatma oynasida bo'lsa, shu xabar eslatma o'rnini bosadi (ketma-ket ikki xabar bormaydi)
    if (e.starts_at < at(e.all_day ? ALLDAY_WINDOW_H : TIMED_WINDOW_H)) await logSent(m.user_id, eventRef(e.id))
  }

  // 1. Tadbirlar
  const { results: events } = await db
    .prepare(
      `SELECT id, title, kind, starts_at, all_day, location_url, audience, course_id FROM events
       WHERE starts_at >= ?1 AND ((all_day = 0 AND starts_at < ?2) OR (all_day = 1 AND starts_at < ?3))
       ORDER BY starts_at LIMIT 20`,
    )
    .bind(nowIso, at(TIMED_WINDOW_H), at(ALLDAY_WINDOW_H))
    .all<EventRow>()

  for (const e of events) {
    if (sent >= BUDGET || stopped) break
    const ref = `event:${e.id}`
    const channel = channelFor(e.audience, env.TELEGRAM_CHANNEL_ID)
    if (channel) {
      const done = await db
        .prepare(`SELECT 1 AS x FROM reminder_log WHERE user_id = ?1 AND ref = ?2`)
        .bind(CHANNEL_USER_ID, ref)
        .first()
      if (!done) await push(CHANNEL_USER_ID, channel, ref, eventMessage(e, 'uz', false))
      continue
    }
    const base = AUDIENCE_SQL[e.audience] ?? AUDIENCE_SQL.all
    const { results: users } = await db
      .prepare(`${base} AND ${ACTIVE} LIMIT ?3`)
      .bind(ref, e.course_id ?? 0, BUDGET - sent)
      .all<Recipient>()
    for (const u of users) {
      if (stopped) break
      await push(u.id, u.telegram_id, ref, eventMessage(e, asLocale(u.locale)))
    }
  }

  // 2. Laboratoriya muddatlari: kursga yozilgan, testni hali topshirmaganlarga
  if (sent < BUDGET && !stopped) {
    const { results: labs } = await db
      .prepare(
        `SELECT l.id, l.course_id, l.title_uz, l.title_ru, l.due_at, c.title_uz AS course_uz, c.title_ru AS course_ru
         FROM labs l JOIN courses c ON c.id = l.course_id
         WHERE l.is_published = 1 AND l.due_at >= ?1 AND l.due_at < ?2
         ORDER BY l.due_at LIMIT 20`,
      )
      .bind(nowIso, at(LAB_WINDOW_H))
      .all<LabRow>()

    for (const l of labs) {
      if (sent >= BUDGET || stopped) break
      const ref = `lab:${l.id}`
      const { results: users } = await db
        .prepare(
          `SELECT u.id, u.telegram_id, u.locale FROM enrollments en JOIN users u ON u.id = en.user_id
           WHERE en.course_id = ?2 AND ${ACTIVE}
             AND NOT EXISTS (SELECT 1 FROM lab_progress p JOIN labs l ON l.id = p.lab_id WHERE p.user_id = u.id AND p.lab_id = ?3 AND ${LAB_DONE})
           LIMIT ?4`,
        )
        .bind(ref, l.course_id, l.id, BUDGET - sent)
        .all<Recipient>()
      for (const u of users) {
        if (stopped) break
        await push(u.id, u.telegram_id, ref, labMessage(l, asLocale(u.locale)))
      }
    }
  }

  // 3. Takrorlash eslatmasi (Duolingo uslubida): kechqurun, bugun kirmagan va takrorlashi borlarga, kuniga bir marta
  if (sent < BUDGET && !stopped && isNudgeHour(now)) {
    const today = tashkentDay(now)
    const ref = `review:${today}`
    const { results: users } = await db
      .prepare(
        `SELECT u.id, u.telegram_id, u.locale, COUNT(*) AS n FROM review_items ri
         JOIN users u ON u.id = ri.user_id
         JOIN labs l ON l.id = ri.lab_id AND l.is_published = 1
         JOIN lab_progress p ON p.lab_id = ri.lab_id AND p.user_id = ri.user_id AND p.test_passed_at IS NOT NULL
         WHERE ri.due_day <= ?2 AND ${ACTIVE}
           AND NOT EXISTS (SELECT 1 FROM user_activity a WHERE a.user_id = u.id AND a.day = ?2)
         GROUP BY u.id LIMIT ?3`,
      )
      .bind(ref, today, BUDGET - sent)
      .all<Recipient & { n: number }>()
    for (const u of users) {
      if (stopped) break
      await push(u.id, u.telegram_id, ref, reviewMessage(u.n, asLocale(u.locale)))
    }
  }

  // Eski loglarni tozalash
  await db.prepare(`DELETE FROM reminder_log WHERE sent_at < datetime('now', '-60 days')`).run()
  return sent
}

/** Takrorlash eslatmasi Toshkent vaqti bilan 19:00 dan keyin yuboriladi */
export const NUDGE_HOUR_TASHKENT = 19

export function isNudgeHour(now: Date): boolean {
  return (now.getUTCHours() + 5) % 24 >= NUDGE_HOUR_TASHKENT
}

export function reviewMessage(n: number, locale: BotLocale): string {
  const text =
    locale === 'ru'
      ? `🧠 Сегодня вас ждут вопросы на повторение: <b>${n}</b>. Пара минут, и серия 🔥 не прервётся!`
      : `🧠 Bugun <b>${n}</b> ta savol takrorlashni kutmoqda. Bir necha daqiqa, va seriyangiz 🔥 uzilmaydi!`
  return text + FOOTER[locale]
}
