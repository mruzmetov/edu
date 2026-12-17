import type { Env } from './env'
import { escapeHtml } from './lib/telegram'
import { tashkentDay } from './lib/gamification'

/**
 * Soatlik cron: yaqinlashayotgan tadbirlar haqida Telegram eslatmasi.
 * Bepul tarifda bitta ishga tushishda 50 ta tashqi so'rov mumkin, shuning uchun 40 ta xabar bilan cheklanadi;
 * qolganlari keyingi soatda yuboriladi (reminder_log takrorlanishdan saqlaydi).
 */
const BUDGET = 40
const TIMED_WINDOW_H = 3 // vaqtli tadbirlar: 3 soat oldin
const ALLDAY_WINDOW_H = 24 // butun kunlik tadbirlar va muddatlar: 24 soat oldin

function fmt(iso: string) {
  return new Date(iso).toLocaleString('uz-UZ', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

const KIND_LABEL: Record<string, string> = {
  live: '🔴 Jonli dars',
  consultation: '💬 Konsultatsiya',
  deadline: '⏰ Muddat',
  announcement: '📣 E\'lon',
  event: '📅 Tadbir',
}

export async function sendReminders(env: Env): Promise<number> {
  if (!env.TELEGRAM_BOT_TOKEN) return 0
  const db = env.DB
  const now = new Date()
  const nowIso = now.toISOString()
  const timedEnd = new Date(now.getTime() + TIMED_WINDOW_H * 3_600_000).toISOString()
  const dayEnd = new Date(now.getTime() + ALLDAY_WINDOW_H * 3_600_000).toISOString()

  const { results: events } = await db
    .prepare(
      `SELECT * FROM events WHERE starts_at >= ?1 AND ((all_day = 0 AND starts_at < ?2) OR (all_day = 1 AND starts_at < ?3)) ORDER BY starts_at LIMIT 20`,
    )
    .bind(nowIso, timedEnd, dayEnd)
    .all<Record<string, unknown>>()

  let sent = 0
  for (const e of events) {
    if (sent >= BUDGET) break
    const ref = `event:${e.id}`
    const audienceSql: Record<string, string> = {
      all: `SELECT id, telegram_id FROM users u WHERE 1 = 1`,
      students: `SELECT id, telegram_id FROM users u WHERE role = 'student'`,
      teachers: `SELECT id, telegram_id FROM users u WHERE role IN ('teacher', 'admin')`,
      course: `SELECT id, telegram_id FROM users u WHERE (id IN (SELECT user_id FROM enrollments WHERE course_id = ?2) OR id = (SELECT teacher_id FROM courses WHERE id = ?2))`,
    }
    const base = audienceSql[e.audience as string] ?? audienceSql.all
    const { results: users } = await db
      .prepare(`${base} AND is_blocked = 0 AND NOT EXISTS (SELECT 1 FROM reminder_log r WHERE r.user_id = u.id AND r.ref = ?1) LIMIT ?3`)
      .bind(ref, e.course_id ?? 0, BUDGET - sent)
      .all<{ id: number; telegram_id: number }>()

    const text =
      `${KIND_LABEL[e.kind as string] ?? KIND_LABEL.event}: <b>${escapeHtml(String(e.title))}</b>\n🕒 ${fmt(String(e.starts_at))}` +
      (e.location_url ? `\n🔗 ${escapeHtml(String(e.location_url))}` : '')

    for (const u of users) {
      const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id: u.telegram_id, text, parse_mode: 'HTML', disable_web_page_preview: true }),
      }).catch(() => null)
      sent++
      // Bot bloklangan bo'lsa ham qayta urinmaslik uchun log yoziladi
      if (res && (res.ok || res.status === 403 || res.status === 400)) {
        await db.prepare(`INSERT OR IGNORE INTO reminder_log (user_id, ref) VALUES (?1, ?2)`).bind(u.id, ref).run()
      }
    }
  }
  sent += await sendReviewNudges(env, now, BUDGET - sent)

  // Eski loglarni tozalash
  await db.prepare(`DELETE FROM reminder_log WHERE sent_at < datetime('now', '-60 days')`).run()
  return sent
}

/** Takrorlash eslatmasi Toshkent vaqti bilan 19:00 dan keyin, kuniga bir marta yuboriladi */
export const NUDGE_HOUR_TASHKENT = 19

export function isNudgeHour(now: Date): boolean {
  return (now.getUTCHours() + 5) % 24 >= NUDGE_HOUR_TASHKENT
}

/**
 * Duolingo uslubidagi yumshoq eslatma: bugun takrorlash kerak bo'lgan savollari bor, lekin bugun hali
 * platformaga kirmagan foydalanuvchilarga Telegram orqali bitta xabar.
 */
async function sendReviewNudges(env: Env, now: Date, budget: number): Promise<number> {
  if (budget <= 0 || !isNudgeHour(now)) return 0
  const db = env.DB
  const today = tashkentDay(now)
  const ref = `review:${today}`
  const { results } = await db
    .prepare(
      `SELECT u.id, u.telegram_id, u.locale, COUNT(*) AS n FROM review_items r
       JOIN users u ON u.id = r.user_id AND u.is_blocked = 0
       JOIN labs l ON l.id = r.lab_id AND l.is_published = 1
       JOIN lab_progress p ON p.lab_id = r.lab_id AND p.user_id = r.user_id AND p.test_passed_at IS NOT NULL
       WHERE r.due_day <= ?1
         AND NOT EXISTS (SELECT 1 FROM user_activity a WHERE a.user_id = u.id AND a.day = ?1)
         AND NOT EXISTS (SELECT 1 FROM reminder_log g WHERE g.user_id = u.id AND g.ref = ?2)
       GROUP BY u.id LIMIT ?3`,
    )
    .bind(today, ref, budget)
    .all<{ id: number; telegram_id: number; locale: string; n: number }>()

  let sent = 0
  for (const u of results) {
    const text =
      u.locale === 'ru'
        ? `🧠 Сегодня вас ждут вопросы на повторение: <b>${u.n}</b>. Пара минут, и серия 🔥 не прервётся!`
        : `🧠 Bugun <b>${u.n}</b> ta savol takrorlashni kutmoqda. Bir necha daqiqa, va seriyangiz 🔥 uzilmaydi!`
    const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: u.telegram_id, text, parse_mode: 'HTML' }),
    }).catch(() => null)
    sent++
    if (res && (res.ok || res.status === 403 || res.status === 400)) {
      await db.prepare(`INSERT OR IGNORE INTO reminder_log (user_id, ref) VALUES (?1, ?2)`).bind(u.id, ref).run()
    }
  }
  return sent
}
