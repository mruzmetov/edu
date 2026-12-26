import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { randomCode, safeEqual, sha256 } from '../lib/crypto'
import { botLocale, escapeHtml, parseCommand, parseStartParam, type BotLocale, type TgUpdate } from '../lib/telegram'
import BOT_COMMANDS from '../../../shared/bot-commands.json'
import { addMessage, cleanText, MANUAL_TTL_MS, notifyUserOfReply, setOperatorManual } from '../lib/chat'

/** Kod amal qilish muddati */
const CODE_TTL_MS = 5 * 60_000
/** Kodni qayta yuborish oralig'i */
const RESEND_COOLDOWN_MS = 30_000

/**
 * Bot matnlari foydalanuvchi tilida. Til tartibi: kirish so'ralgan paytdagi sayt tili, keyin foydalanuvchining
 * saqlangan tili (users.locale), oxirida Telegram ilovasi tili.
 */
type TextKey = 'greeting' | 'help' | 'stopped' | 'resumed' | 'notRegistered' | 'blocked' | 'expired' | 'otherAccount' | 'justSent'
const TEXT: Record<BotLocale, Record<TextKey, string>> = {
  uz: {
    greeting:
      "Assalomu alaykum! Bu <b>Zinnuraxon Education</b> boti.\n\nKirish kodini olish uchun saytdagi <b>«Telegram orqali kirish»</b> tugmasini bosing.\n\nBuyruqlar: /help",
    help:
      'Bu <b>Zinnuraxon Education</b> boti.\n\n' +
      "• <b>Saytga kirish:</b> saytdagi «Telegram orqali kirish» tugmasini bosing, bot sizga bir martalik kod yuboradi.\n" +
      "• /stop: jonli darslar va muddatlar haqidagi eslatmalarni o'chirish\n" +
      '• /resume: eslatmalarni qayta yoqish\n' +
      '• /id: Telegram ID raqamingiz',
    stopped: "Eslatmalar o'chirildi. Kirish kodlari avvalgidek keladi.\n\nQayta yoqish: /resume",
    resumed: "Eslatmalar yoqildi. Jonli darslar va muddatlar haqida oldindan xabar beramiz.\n\nO'chirish: /stop",
    notRegistered: "Siz hali saytga kirmagansiz. Avval saytdagi «Telegram orqali kirish» tugmasini bosing.",
    blocked: "Hisobingiz bloklangan, shuning uchun kirish kodi yuborilmaydi. Savollar bo'lsa, administratorga murojaat qiling.",
    expired: "Bu havolaning muddati tugagan. Saytga qaytib, «Telegram orqali kirish» tugmasini qayta bosing.",
    otherAccount: "Bu havola boshqa hisob uchun yaratilgan. Saytdan yangi havola oling.",
    justSent: 'Kod hozirgina yuborildi. Iltimos, yuqoridagi xabarni tekshiring.',
  },
  ru: {
    greeting:
      'Здравствуйте! Это бот <b>Zinnuraxon Education</b>.\n\nЧтобы получить код входа, нажмите на сайте кнопку <b>«Войти через Telegram»</b>.\n\nКоманды: /help',
    help:
      'Это бот <b>Zinnuraxon Education</b>.\n\n' +
      '• <b>Вход на сайт:</b> нажмите на сайте «Войти через Telegram», бот пришлёт одноразовый код.\n' +
      '• /stop: отключить напоминания о живых занятиях и сроках\n' +
      '• /resume: снова включить напоминания\n' +
      '• /id: ваш Telegram ID',
    stopped: 'Напоминания отключены. Коды входа будут приходить как обычно.\n\nВключить снова: /resume',
    resumed: 'Напоминания включены. Мы заранее сообщим о живых занятиях и сроках.\n\nОтключить: /stop',
    notRegistered: 'Вы ещё не входили на сайт. Сначала нажмите на сайте «Войти через Telegram».',
    blocked: 'Ваш аккаунт заблокирован, поэтому код входа не отправляется. По вопросам обратитесь к администратору.',
    expired: 'Срок действия этой ссылки истёк. Вернитесь на сайт и снова нажмите «Войти через Telegram».',
    otherAccount: 'Эта ссылка создана для другого аккаунта. Получите новую ссылку на сайте.',
    justSent: 'Код только что отправлен. Пожалуйста, проверьте сообщение выше.',
  },
}

/** Kirish kodi xabari */
const CODE_TEXT: Record<BotLocale, (name: string, code: string) => string> = {
  uz: (name, code) => `Salom, ${name}!\n\nZinnuraxon Education'ga kirish kodingiz:\n\n<code>${code}</code>\n\nKod 5 daqiqa amal qiladi. Uni hech kimga bermang.`,
  ru: (name, code) => `Здравствуйте, ${name}!\n\nВаш код для входа в Zinnuraxon Education:\n\n<code>${code}</code>\n\nКод действует 5 минут. Никому его не сообщайте.`,
}

const asBotLocale = (v: unknown): BotLocale | null => (v === 'ru' || v === 'uz' ? v : null)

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
  // Saytda tanlangan til Telegram ilovasi tilidan ustun: foydalanuvchi saytni ruscha o'qisa, bot ham ruscha yozadi
  const known = await c.env.DB.prepare(`SELECT locale, is_blocked, role FROM users WHERE telegram_id = ?1`).bind(from.id).first<{ locale: string; is_blocked: number; role: string }>()
  const fallbackLocale = asBotLocale(known?.locale) ?? botLocale(from.language_code)
  let tr = TEXT[fallbackLocale]
  const command = parseCommand(msg.text)

  // Operator (admin): chat xabariga "reply" qilib javob beradi va /online, /offline bilan holatini almashtiradi
  if (msg.reply_to_message || command === 'online' || command === 'offline') {
    const isAdmin = known?.role === 'admin' && !known.is_blocked
    if (isAdmin && (command === 'online' || command === 'offline')) {
      await setOperatorManual(c.env.DB, command === 'online')
      const hours = Math.round(MANUAL_TTL_MS / 3_600_000)
      return reply(
        command === 'online'
          ? `🟢 Siz onlaynsiz: saytdagi chatda «Operator onlayn» ko‘rinadi.\n\nBu holat ${hours} soatdan keyin o‘zi o‘chadi. Uzaytirish uchun /online ni qayta yuboring.\n\nO‘chirish: /offline`
          : '⚪ Siz oflaynsiz: chatda telefon raqami taklif qilinadi.\n\nYoqish: /online',
      )
    }
    if (isAdmin && msg.reply_to_message) {
      const link = await c.env.DB.prepare(`SELECT thread_id FROM chat_tg_links WHERE tg_chat_id = ?1 AND tg_message_id = ?2`)
        .bind(msg.chat.id, msg.reply_to_message.message_id)
        .first<{ thread_id: number }>()
      if (link) {
        const text = cleanText(msg.text)
        if (!text) return reply('Faqat matnli javob yuborish mumkin.')
        await addMessage(c.env.DB, link.thread_id, 'operator', text)
        // Foydalanuvchi chatni yopgan bo'lsa, javob haqida Telegramda xabar oladi
        const notice = notifyUserOfReply(c.env, { threadId: link.thread_id, text, origin: new URL(c.req.url).origin })
        try {
          c.executionCtx.waitUntil(notice)
        } catch {
          await notice // ExecutionContext yo'q muhit (testlar)
        }
        return reply('✅ Javob saytdagi chatga yuborildi.')
      }
    }
    if (command === 'online' || command === 'offline') return reply(tr.help)
  }
  if (command === 'id') return reply(`Sizning Telegram ID raqamingiz: <code>${from.id}</code>`)
  if (command === 'help') return reply(tr.help)
  if (command === 'stop' || command === 'resume') {
    const res = await c.env.DB.prepare(`UPDATE users SET reminders_off = ?2 WHERE telegram_id = ?1`)
      .bind(from.id, command === 'stop' ? 1 : 0)
      .run()
    if (!res.meta.changes) return reply(tr.notRegistered)
    return reply(command === 'stop' ? tr.stopped : tr.resumed)
  }

  const requestId = parseStartParam(msg.text)
  if (!requestId) return reply(tr.greeting)

  const now = Date.now()
  const nowIso = new Date(now).toISOString()
  const req = await c.env.DB.prepare(
    `SELECT telegram_id, expires_at, consumed_at, code_sent_at, locale FROM login_requests WHERE id = ?1`,
  )
    .bind(requestId)
    .first<{ telegram_id: number | null; expires_at: string; consumed_at: string | null; code_sent_at: string | null; locale: string | null }>()

  // Kirish so'ralgan paytdagi sayt tili (foydalanuvchi uni saytda o'zi tanlagan bo'lsa) hammasidan ustun
  const siteLocale = asBotLocale(req?.locale)
  const locale = siteLocale ?? fallbackLocale
  tr = TEXT[locale]

  if (!req || req.consumed_at || req.expires_at <= nowIso) return reply(tr.expired)
  // Havola boshqa Telegram hisobi tomonidan allaqachon ishlatilgan
  if (req.telegram_id && req.telegram_id !== msg.from.id) return reply(tr.otherAccount)
  if (req.code_sent_at && now - Date.parse(req.code_sent_at) < RESEND_COOLDOWN_MS) return reply(tr.justSent)

  // Bloklangan foydalanuvchiga kod yubormaymiz (sayt baribir kirgizmaydi): sababini botning o'zida aytamiz
  if (known?.is_blocked) return reply(tr.blocked)

  // Yangi foydalanuvchi tili: sayt tili, bo'lmasa Telegram ilovasi tili. Mavjud foydalanuvchida faqat saytda tanlangan til yoziladi
  await c.env.DB.prepare(
    `INSERT INTO users (telegram_id, first_name, last_name, username, locale)
     VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT (telegram_id) DO UPDATE SET
       first_name = CASE WHEN users.name_edited = 1 THEN users.first_name ELSE excluded.first_name END,
       last_name = CASE WHEN users.name_edited = 1 THEN users.last_name ELSE excluded.last_name END,
       username = excluded.username,
       locale = COALESCE(?6, users.locale)`,
  )
    .bind(from.id, from.first_name.slice(0, 100), from.last_name?.slice(0, 100) ?? null, from.username ?? null, locale, siteLocale)
    .run()

  const code = randomCode()
  await c.env.DB.prepare(
    `UPDATE login_requests SET telegram_id = ?2, code_hash = ?3, code_sent_at = ?4, attempts = 0, expires_at = ?5 WHERE id = ?1`,
  )
    .bind(requestId, from.id, await sha256(`${requestId}:${code}`), nowIso, new Date(now + CODE_TTL_MS).toISOString())
    .run()

  return reply(CODE_TEXT[locale](escapeHtml(from.first_name), code))
})

/** Sozlamalar holati: qiymatlarning o'zi emas, faqat bor yoki yo'qligi ko'rsatiladi */
const setupStatus = (env: { TELEGRAM_BOT_TOKEN?: string; TELEGRAM_WEBHOOK_SECRET?: string; TELEGRAM_BOT_USERNAME?: string }) => {
  const row = (name: string, ok: boolean, note: string) =>
    `<li>${ok ? '✅' : '❌'} <code>${name}</code>: ${escapeHtml(note)}</li>`
  const missing = !env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET || !env.TELEGRAM_BOT_USERNAME
  return (
    `<ul>` +
    row('TELEGRAM_BOT_TOKEN', !!env.TELEGRAM_BOT_TOKEN, env.TELEGRAM_BOT_TOKEN ? 'kiritilgan' : "yo'q (Secret sifatida kiriting)") +
    row('TELEGRAM_WEBHOOK_SECRET', !!env.TELEGRAM_WEBHOOK_SECRET, env.TELEGRAM_WEBHOOK_SECRET ? 'kiritilgan' : "yo'q (Secret sifatida kiriting)") +
    row('TELEGRAM_BOT_USERNAME', !!env.TELEGRAM_BOT_USERNAME, env.TELEGRAM_BOT_USERNAME ? `@${env.TELEGRAM_BOT_USERNAME}` : "yo'q") +
    `</ul>` +
    (missing
      ? `<p><b>Avval yetishmayotgan qiymatlarni kiriting:</b> Cloudflare → Workers → edu → Settings → Variables and Secrets → Add → turi <b>Secret</b>. Keyin shu sahifani yangilang.</p>`
      : '')
  )
}

const setupForm = (status: string) => `<!doctype html>
<html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Botni ulash</title>
<style>body{font:16px system-ui,sans-serif;max-width:28rem;margin:4rem auto;padding:0 1rem;color:#241a3a}
input,button{font:inherit;width:100%;box-sizing:border-box;padding:.7rem .9rem;border-radius:.6rem;border:1px solid #cdbff0;margin-top:.6rem}
button{background:#5a2fb0;color:#fff;border:0;font-weight:600;cursor:pointer}</style></head>
<body><h1>Botni saytga ulash</h1>
${status}
<p>TELEGRAM_WEBHOOK_SECRET qiymatini kiriting. Kalit manzil qatoriga yozilmaydi, shuning uchun brauzer tarixida va jurnallarda qolmaydi.</p>
<form method="post" autocomplete="off"><input type="password" name="key" required minlength="16" aria-label="Kalit"><button>Ulash</button></form>
</body></html>`

/**
 * Bir martalik sozlash: brauzerda /api/telegram/setup ni ochib, formaga TELEGRAM_WEBHOOK_SECRET kiritiladi.
 * Shunda bot shu saytga ulanadi (setWebhook), bot nomi, tavsifi va buyruqlari (uz, ru) o'rnatiladi.
 * Kalit POST so'rov tanasida yuboriladi: ?key= ko'rinishida brauzer tarixi va Cloudflare jurnallarida qolardi.
 */
telegram.get('/setup', (c) => {
  c.header('Cache-Control', 'no-store')
  return c.html(setupForm(setupStatus(c.env)))
})

telegram.post('/setup', async (c) => {
  c.header('Cache-Control', 'no-store')
  const secret = c.env.TELEGRAM_WEBHOOK_SECRET
  const token = c.env.TELEGRAM_BOT_TOKEN
  if (!secret || !token) {
    return c.text("TELEGRAM_BOT_TOKEN va TELEGRAM_WEBHOOK_SECRET Cloudflare'da secret sifatida kiritilmagan.", 503)
  }
  const form = await c.req.parseBody().catch(() => ({}) as Record<string, unknown>)
  const key = typeof form.key === 'string' ? form.key : ''
  if (!safeEqual(key, secret)) return c.text("Kalit noto'g'ri.", 403)
  if (!/^[A-Za-z0-9_-]{16,256}$/.test(secret)) {
    return c.text("TELEGRAM_WEBHOOK_SECRET kamida 16 belgi bo'lsin va faqat lotin harflari, raqamlar, _ va - dan iborat bo'lsin.", 400)
  }
  const origin = new URL(c.req.url).origin
  const api = async <T,>(method: string, body: unknown) => {
    const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null)
    if (!r) return { ok: false, description: "Telegram bilan aloqa yo'q" } as { ok: boolean; description?: string; result?: T }
    return ((await r.json().catch(() => ({ ok: false, description: `HTTP ${r.status}` }))) as { ok: boolean; description?: string; result?: T })
  }
  const call = async (method: string, body: unknown) => {
    const j = await api(method, body)
    return `${method}: ${j.ok ? 'OK' : `XATO (${j.description ?? 'nomaʼlum'})`}`
  }

  // Token to'g'rimi va saytdagi bot nomi tokenning botiga mosmi
  const me = await api<{ username?: string }>('getMe', {})
  if (!me.ok) {
    return c.text(
      `⚠️ TELEGRAM_BOT_TOKEN noto'g'ri yoki eskirgan: ${me.description ?? ''}\n\n@BotFather dan tokenni qayta oling va Cloudflare'da Secret sifatida yangilang.`,
      502,
    )
  }
  const realName = me.result?.username ?? ''
  const configured = c.env.TELEGRAM_BOT_USERNAME ?? ''
  const nameLine =
    realName.toLowerCase() === configured.toLowerCase()
      ? `getMe: OK (@${realName})`
      : `getMe: XATO (token @${realName} botiga tegishli, saytda esa TELEGRAM_BOT_USERNAME = "${configured}". wrangler.jsonc dagi qiymatni "${realName}" ga o'zgartiring)`

  const lines = [
    nameLine,
    await call('setWebhook', { url: `${origin}/api/telegram/webhook`, secret_token: secret, allowed_updates: ['message'], drop_pending_updates: true }),
    await call('setMyName', { name: 'Zinnuraxon Education' }),
    await call('setMyShortDescription', { short_description: 'Zinnuraxon Education: saytga kirish kodi va eslatmalar' }),
    await call('setMyDescription', {
      description: "Zinnuraxon Education: saytga kirish uchun bir martalik kod beradi va jonli darslar, muddatlar haqida eslatadi.",
    }),
    await call('setMyCommands', { commands: BOT_COMMANDS.uz }),
    await call('setMyCommands', { commands: BOT_COMMANDS.ru, language_code: 'ru' }),
  ]
  const info = await api<{ url?: string; pending_update_count?: number; last_error_message?: string }>('getWebhookInfo', {})
  if (info.ok && info.result) {
    lines.push(`getWebhookInfo: ${info.result.url || "(webhook o'rnatilmagan)"}, navbatda ${info.result.pending_update_count ?? 0} ta xabar`)
  }
  const ok = lines.every((l) => /: OK( \(@[^)]*\))?$/.test(l) || l.startsWith('getWebhookInfo:'))
  return c.text(`${ok ? `✅ Bot ${origin} saytiga ulandi.` : '⚠️ Botni ulashda xato bor:'}\n\n${lines.join('\n')}`, ok ? 200 : 502)
})
