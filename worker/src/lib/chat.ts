import type { Env } from '../env'
import { escapeHtml, type BotLocale } from './telegram'

/**
 * Chat: har foydalanuvchiga bitta suhbat (chat_threads). mode = 'ai' bo'lsa AI yordamchi,
 * 'operator' bo'lsa admin javob beradi. Admin saytdagi paneldan yoki Telegramda bot xabariga "reply" qilib yozadi.
 */
export type Sender = 'user' | 'ai' | 'operator' | 'system'

/**
 * Tizim xabarlari matn emas, kod sifatida saqlanadi: mijoz ularni o'z tilida ko'rsatadi.
 * operator_waiting: operator onlayn, javob kutilmoqda; operator_offline: oflayn, telefon taklif qilinadi;
 * operator_closed: operator suhbatni yakunladi; access_granted: kursga kirish ochildi ("access_granted:<kurs nomi>" ko'rinishida ham keladi); ai_unavailable: AI javob bera olmadi.
 */
export type SystemCode = 'operator_waiting' | 'operator_offline' | 'operator_closed' | 'access_granted' | 'ai_unavailable'

export interface ChatMessage {
  id: number
  sender: Sender
  body: string
  at: string
}

export interface ThreadRow {
  id: number
  user_id: number
  mode: 'ai' | 'operator'
  course_id: number | null
  unread_admin: number
  unread_user: number
  typing_at: string | null
  /** Foydalanuvchi chat oynasini oxirgi marta ochiq tutgan vaqt */
  user_seen_at?: string | null
  /** Operator javobi haqida Telegram xabari yuborilgan vaqt */
  user_notified_at?: string | null
  created_at: string
  updated_at: string
}

/** Panel shu vaqt ichida ko'ringan bo'lsa operator onlayn hisoblanadi */
export const OPERATOR_FRESH_MS = 90_000
/** Operator shu vaqt ichida yozgan bo'lsa "yozmoqda" ko'rsatiladi */
export const TYPING_FRESH_MS = 8_000
/**
 * Qo'lda yoqilgan "onlayn" (botda /online yoki paneldagi belgi) shu muddatdan keyin o'zi o'chadi:
 * operator o'chirishni unutsa, chat kunlab "Operator onlayn" deb turmasin.
 */
export const MANUAL_TTL_MS = 12 * 3_600_000
/** Chat oynasi shu vaqt ichida so'rov yuborgan bo'lsa, foydalanuvchi suhbatni ko'rib turibdi deb hisoblanadi */
export const USER_SEEN_FRESH_MS = 60_000
/** user_seen_at har so'rovda emas, shu oraliqda bir marta yoziladi */
export const USER_SEEN_WRITE_MS = 20_000
export const MAX_TEXT = 1000
const K_MANUAL = 'operator_online'
const K_SEEN = 'operator_seen_at'

export const cleanText = (v: unknown): string => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, MAX_TEXT) : '')

export const toMessage = (r: Record<string, unknown>): ChatMessage => ({ id: Number(r.id), sender: r.sender as Sender, body: String(r.body), at: String(r.created_at) })

async function getSettings(db: D1Database, keys: string[]): Promise<Record<string, { value: string; updatedAt: string }>> {
  const { results } = await db
    .prepare(`SELECT key, value, updated_at FROM app_settings WHERE key IN (${keys.map((_, i) => `?${i + 1}`).join(', ')})`)
    .bind(...keys)
    .all<{ key: string; value: string; updated_at: string }>()
  return Object.fromEntries(results.map((r) => [r.key, { value: r.value, updatedAt: r.updated_at }]))
}

function setSetting(db: D1Database, key: string, value: string, now = new Date()) {
  return db
    .prepare(`INSERT INTO app_settings (key, value, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`)
    .bind(key, value, now.toISOString())
    .run()
}

export interface OperatorStatus {
  /** Foydalanuvchiga ko'rsatiladigan holat */
  online: boolean
  /** Qo'lda yoqilgan (botda /online yoki paneldagi tugma) va muddati hali tugamagan */
  manual: boolean
  /** Qo'lda yoqilgan holat qachon o'zi o'chadi (ISO); yoqilmagan bo'lsa null */
  manualUntil: string | null
  /** Admin panelidagi chat sahifasi hozir ochiq */
  panel: boolean
}

export async function operatorStatus(db: D1Database, now = new Date()): Promise<OperatorStatus> {
  const s = await getSettings(db, [K_MANUAL, K_SEEN])
  const until = s[K_MANUAL]?.value === '1' ? Date.parse(s[K_MANUAL].updatedAt) + MANUAL_TTL_MS : NaN
  const manual = Number.isFinite(until) && now.getTime() < until
  const seen = Date.parse(s[K_SEEN]?.value ?? '')
  const panel = Number.isFinite(seen) && now.getTime() - seen < OPERATOR_FRESH_MS
  return { online: manual || panel, manual, manualUntil: manual ? new Date(until).toISOString() : null, panel }
}

export const setOperatorManual = (db: D1Database, online: boolean, now = new Date()) => setSetting(db, K_MANUAL, online ? '1' : '0', now)

/** Admin paneli ochiqligini belgilaydi. Har so'rovda yozmaslik uchun 30 soniyada bir marta yangilanadi */
export async function touchOperatorSeen(db: D1Database, now = new Date()): Promise<void> {
  const s = await getSettings(db, [K_SEEN])
  const seen = Date.parse(s[K_SEEN]?.value ?? '')
  if (!Number.isFinite(seen) || now.getTime() - seen > 30_000) await setSetting(db, K_SEEN, now.toISOString(), now)
}

export const findThread = (db: D1Database, userId: number) => db.prepare(`SELECT * FROM chat_threads WHERE user_id = ?1`).bind(userId).first<ThreadRow>()

export async function ensureThread(db: D1Database, userId: number, now = new Date()): Promise<ThreadRow> {
  const iso = now.toISOString()
  await db.prepare(`INSERT OR IGNORE INTO chat_threads (user_id, created_at, updated_at) VALUES (?1, ?2, ?2)`).bind(userId, iso).run()
  return (await findThread(db, userId))!
}

/** Xabar qo'shadi va suhbat hisoblagichlarini yangilaydi */
export async function addMessage(db: D1Database, threadId: number, sender: Sender, body: string, now = new Date()): Promise<ChatMessage> {
  const iso = now.toISOString()
  const row = await db.prepare(`INSERT INTO chat_messages (thread_id, sender, body, created_at) VALUES (?1, ?2, ?3, ?4) RETURNING id`).bind(threadId, sender, body, iso).first<{ id: number }>()
  // Foydalanuvchi xabari faqat operator rejimida "javob kutmoqda" hisoblanadi: AI bilan suhbat adminni bezovta qilmaydi
  const bump = sender === 'user' ? ", unread_admin = unread_admin + (mode = 'operator'), user_seen_at = ?2" : sender === 'operator' ? ", unread_user = unread_user + 1, unread_admin = 0, mode = 'operator', typing_at = NULL" : ''
  await db.prepare(`UPDATE chat_threads SET updated_at = ?2${bump} WHERE id = ?1`).bind(threadId, iso).run()
  return { id: row!.id, sender, body, at: iso }
}

export async function loadMessages(db: D1Database, threadId: number, afterId = 0, limit = 60): Promise<ChatMessage[]> {
  const { results } = await db
    .prepare(`SELECT * FROM (SELECT id, sender, body, created_at FROM chat_messages WHERE thread_id = ?1 AND id > ?2 ORDER BY id DESC LIMIT ?3) ORDER BY id`)
    .bind(threadId, afterId, limit)
    .all<Record<string, unknown>>()
  return results.map(toMessage)
}

export const isTyping = (thread: Pick<ThreadRow, 'typing_at'>, now = new Date()) => !!thread.typing_at && now.getTime() - Date.parse(thread.typing_at) < TYPING_FRESH_MS

export interface NotifyInput {
  threadId: number
  name: string
  username: string | null
  text: string
  course?: string | null
}

/**
 * Yangi xabarni adminlarga Telegram orqali yetkazadi. Har yuborilgan xabar chat_tg_links ga yoziladi:
 * admin o'sha xabarga "reply" qilsa, webhook javobni shu suhbatga qo'shadi.
 * Bot tokeni bo'lmasa (masalan, lokal ishga tushirishda) hech narsa yuborilmaydi.
 */
export async function notifyOperators(env: Pick<Env, 'DB' | 'TELEGRAM_BOT_TOKEN'>, input: NotifyInput, fetcher: typeof fetch = fetch): Promise<number> {
  const token = env.TELEGRAM_BOT_TOKEN
  if (!token) return 0
  const db = env.DB
  const { results: admins } = await db.prepare(`SELECT telegram_id FROM users WHERE role = 'admin' AND is_blocked = 0 ORDER BY id LIMIT 5`).all<{ telegram_id: number }>()
  const text =
    `💬 <b>${escapeHtml(input.name)}</b>${input.username ? ` (@${escapeHtml(input.username)})` : ''}` +
    (input.course ? `\n📚 ${escapeHtml(input.course)}` : '') +
    `\n\n${escapeHtml(input.text)}` +
    `\n\n<i>Javob berish uchun shu xabarga «Reply» qiling. Holat: /online · /offline</i>`
  let sent = 0
  for (const a of admins) {
    try {
      const r = await fetcher(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id: a.telegram_id, text, parse_mode: 'HTML', disable_web_page_preview: true }),
      })
      const j = (await r.json().catch(() => null)) as { ok?: boolean; result?: { message_id?: number } } | null
      if (j?.ok && j.result?.message_id) {
        await db
          .prepare(`INSERT OR REPLACE INTO chat_tg_links (tg_chat_id, tg_message_id, thread_id, created_at) VALUES (?1, ?2, ?3, ?4)`)
          .bind(a.telegram_id, j.result.message_id, input.threadId, new Date().toISOString())
          .run()
        sent++
      }
    } catch {
      // Bitta adminga yetmasa, qolganlariga yuborishda davom etamiz
    }
  }
  return sent
}

/** Chat oynasi ochiq turganini belgilaydi (har so'rovda yozmaslik uchun oraliq bilan) va operator xabarlarini o'qilgan qiladi */
export async function markUserSeen(db: D1Database, thread: Pick<ThreadRow, 'id' | 'unread_user' | 'user_seen_at'>, now = new Date()): Promise<void> {
  const seen = Date.parse(thread.user_seen_at ?? '')
  const stale = !Number.isFinite(seen) || now.getTime() - seen > USER_SEEN_WRITE_MS
  if (thread.unread_user > 0 || stale) await db.prepare(`UPDATE chat_threads SET unread_user = 0, user_seen_at = ?2 WHERE id = ?1`).bind(thread.id, now.toISOString()).run()
}

const REPLY_NOTICE: Record<BotLocale, (text: string, url: string) => string> = {
  uz: (text, url) => `💬 <b>Zinnuraxon Education</b> operatori javob berdi:\n\n${text}\n\nSuhbatni davom ettirish: ${url}`,
  ru: (text, url) => `💬 Оператор <b>Zinnuraxon Education</b> ответил:\n\n${text}\n\nПродолжить разговор: ${url}`,
}

/**
 * Operator javobini foydalanuvchiga Telegram orqali ham yetkazadi: u saytni yopgan bo'lsa, javobni qaytib kirgandagina ko'rardi.
 * Chat oynasi ochiq turgan bo'lsa (user_seen_at yangi) xabar yuborilmaydi. Bitta yo'qlik davrida faqat bitta xabar:
 * operator ketma-ket yozsa ham foydalanuvchi bezovta qilinmaydi, qolganini saytda o'qiydi.
 * Bu eslatma emas, foydalanuvchining o'z murojaatiga javob, shuning uchun /stop ta'sir qilmaydi.
 */
export async function notifyUserOfReply(
  env: Pick<Env, 'DB' | 'TELEGRAM_BOT_TOKEN'>,
  input: { threadId: number; text: string; origin: string },
  fetcher: typeof fetch = fetch,
  now = new Date(),
): Promise<boolean> {
  const token = env.TELEGRAM_BOT_TOKEN
  if (!token) return false
  const row = await env.DB.prepare(
    `SELECT t.user_seen_at, t.user_notified_at, u.telegram_id, u.locale, u.is_blocked FROM chat_threads t JOIN users u ON u.id = t.user_id WHERE t.id = ?1`,
  )
    .bind(input.threadId)
    .first<{ user_seen_at: string | null; user_notified_at: string | null; telegram_id: number; locale: string; is_blocked: number }>()
  if (!row || row.is_blocked) return false
  const seen = Date.parse(row.user_seen_at ?? '')
  if (Number.isFinite(seen) && now.getTime() - seen < USER_SEEN_FRESH_MS) return false
  const notified = Date.parse(row.user_notified_at ?? '')
  if (Number.isFinite(notified) && (!Number.isFinite(seen) || notified >= seen)) return false
  const short = input.text.length > 300 ? `${input.text.slice(0, 300)}…` : input.text
  const text = REPLY_NOTICE[row.locale === 'ru' ? 'ru' : 'uz'](escapeHtml(short), `${input.origin}/?chat=1`)
  try {
    const r = await fetcher(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: row.telegram_id, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    })
    if (!r.ok) return false
  } catch {
    return false
  }
  await env.DB.prepare(`UPDATE chat_threads SET user_notified_at = ?2 WHERE id = ?1`).bind(input.threadId, now.toISOString()).run()
  return true
}
