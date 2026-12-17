import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { randomCode, safeEqual, sha256 } from '../lib/crypto'
import { escapeHtml, isIdCommand, parseAdminClaim, parseStartParam, type TgUpdate } from '../lib/telegram'

/** Kod amal qilish muddati */
const CODE_TTL_MS = 5 * 60_000
/** Kodni qayta yuborish oralig'i */
const RESEND_COOLDOWN_MS = 30_000

export const telegram = new Hono<AppEnv>()

/**
 * Telegram webhook. Javob webhook javobining o'zida yuboriladi
 * (https://core.telegram.org/bots/api#making-requests-when-getting-updates),
 * shuning uchun qo'shimcha so'rov va bot tokeni kerak emas.
 */
telegram.post('/webhook', async (c) => {
  const expected = c.env.TELEGRAM_WEBHOOK_SECRET
  const got = c.req.header('x-telegram-bot-api-secret-token') ?? ''
  if (!expected || !safeEqual(got, expected)) return c.json({ error: 'forbidden' }, 403)

  const update = await c.req.json<TgUpdate>().catch(() => null)
  const msg = update?.message
  if (!msg?.from || msg.from.is_bot || msg.chat.type !== 'private') return c.body(null, 200)

  const reply = (text: string) =>
    c.json({ method: 'sendMessage', chat_id: msg.chat.id, text, parse_mode: 'HTML', protect_content: true })

  const from = msg.from

  if (isIdCommand(msg.text)) return reply(`Sizning Telegram ID raqamingiz: <code>${from.id}</code>`)

  const claim = parseAdminClaim(msg.text)
  if (claim !== null) {
    const secret = c.env.ADMIN_CLAIM_SECRET
    if (!secret || !safeEqual(claim, secret)) return reply("Maxfiy so'z noto'g'ri.")
    const res = await c.env.DB.prepare(`UPDATE users SET role = 'admin' WHERE telegram_id = ?1`).bind(from.id).run()
    if (!res.meta.changes) return reply("Avval saytga bir marta Telegram orqali kiring, keyin bu buyruqni qayta yuboring.")
    return reply("Tayyor! Siz endi <b>administrator</b>siz. Saytdagi sahifani yangilang.\n\nXavfsizlik uchun keyin ADMIN_CLAIM_SECRET ni o'chirib qo'ying.")
  }

  const requestId = parseStartParam(msg.text)
  if (!requestId) {
    return reply(
      "Assalomu alaykum! Bu <b>Try Merge Academy</b> boti.\n\nKirish kodini olish uchun saytdagi <b>«Telegram orqali kirish»</b> tugmasini bosing.",
    )
  }

  const now = Date.now()
  const nowIso = new Date(now).toISOString()
  const req = await c.env.DB.prepare(
    `SELECT telegram_id, expires_at, consumed_at, code_sent_at FROM login_requests WHERE id = ?1`,
  )
    .bind(requestId)
    .first<{ telegram_id: number | null; expires_at: string; consumed_at: string | null; code_sent_at: string | null }>()

  if (!req || req.consumed_at || req.expires_at <= nowIso) {
    return reply("Bu havolaning muddati tugagan. Saytga qaytib, «Telegram orqali kirish» tugmasini qayta bosing.")
  }
  // Havola boshqa Telegram hisobi tomonidan allaqachon ishlatilgan
  if (req.telegram_id && req.telegram_id !== msg.from.id) {
    return reply("Bu havola boshqa hisob uchun yaratilgan. Saytdan yangi havola oling.")
  }
  if (req.code_sent_at && now - Date.parse(req.code_sent_at) < RESEND_COOLDOWN_MS) {
    return reply('Kod hozirgina yuborildi. Iltimos, yuqoridagi xabarni tekshiring.')
  }

  await c.env.DB.prepare(
    `INSERT INTO users (telegram_id, first_name, last_name, username, locale)
     VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT (telegram_id) DO UPDATE SET
       first_name = excluded.first_name, last_name = excluded.last_name, username = excluded.username`,
  )
    .bind(from.id, from.first_name.slice(0, 100), from.last_name?.slice(0, 100) ?? null, from.username ?? null, from.language_code === 'ru' ? 'ru' : 'uz')
    .run()

  const code = randomCode()
  await c.env.DB.prepare(
    `UPDATE login_requests SET telegram_id = ?2, code_hash = ?3, code_sent_at = ?4, attempts = 0, expires_at = ?5 WHERE id = ?1`,
  )
    .bind(requestId, from.id, await sha256(`${requestId}:${code}`), nowIso, new Date(now + CODE_TTL_MS).toISOString())
    .run()

  return reply(
    `Salom, ${escapeHtml(from.first_name)}!\n\nTry Merge Academy'ga kirish kodingiz:\n\n<code>${code}</code>\n\nKod 5 daqiqa amal qiladi. Uni hech kimga bermang.`,
  )
})

/**
 * Bir martalik sozlash: brauzerda /api/telegram/setup?key=<TELEGRAM_WEBHOOK_SECRET> ni ochish
 * botni shu saytga ulaydi (setWebhook) va bot tavsifi/buyruqlarini o'rnatadi.
 * Terminal yoki tokenni qo'lda yozish shart emas: token Cloudflare secret dan olinadi.
 */
telegram.get('/setup', async (c) => {
  const secret = c.env.TELEGRAM_WEBHOOK_SECRET
  const token = c.env.TELEGRAM_BOT_TOKEN
  if (!secret || !token) {
    return c.text("TELEGRAM_BOT_TOKEN va TELEGRAM_WEBHOOK_SECRET Cloudflare'da secret sifatida kiritilmagan.", 503)
  }
  if (!safeEqual(c.req.query('key') ?? '', secret)) return c.text("Kalit noto'g'ri.", 403)
  if (!/^[A-Za-z0-9_-]{16,256}$/.test(secret)) {
    return c.text("TELEGRAM_WEBHOOK_SECRET kamida 16 belgi bo'lsin va faqat lotin harflari, raqamlar, _ va - dan iborat bo'lsin.", 400)
  }
  const origin = new URL(c.req.url).origin
  const call = async (method: string, body: unknown) => {
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null)
    if (!r) return `${method}: XATO (Telegram bilan aloqa yo'q)`
    const j = (await r.json().catch(() => ({}))) as { ok?: boolean; description?: string }
    return `${method}: ${j.ok ? 'OK' : `XATO (${j.description ?? r.status})`}`
  }
  const lines = [
    await call('setWebhook', { url: `${origin}/api/telegram/webhook`, secret_token: secret, allowed_updates: ['message'], drop_pending_updates: true }),
    await call('setMyName', { name: 'Try Merge Academy' }),
    await call('setMyShortDescription', { short_description: 'Try Merge Academy: saytga kirish kodi' }),
    await call('setMyDescription', { description: 'Try Merge Academy: saytga kirish uchun bir martalik kod beruvchi bot.' }),
    await call('setMyCommands', {
      commands: [
        { command: 'start', description: 'Boshlash' },
        { command: 'id', description: 'Telegram ID raqamim' },
      ],
    }),
  ]
  const ok = lines.every((l) => l.endsWith(': OK'))
  return c.text(`${ok ? `✅ Bot ${origin} saytiga ulandi.` : '⚠️ Botni ulashda xato bor:'}\n\n${lines.join('\n')}`, ok ? 200 : 502)
})
