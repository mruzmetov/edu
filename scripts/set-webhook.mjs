#!/usr/bin/env node
// Telegram bot webhook ni Worker manziliga ulaydi.
// Ishlatish (token faqat muhit o'zgaruvchisida, repozitoriyga yozilmaydi):
//   TELEGRAM_BOT_TOKEN=... TELEGRAM_WEBHOOK_SECRET=... node scripts/set-webhook.mjs https://edu.example.com
import BOT_COMMANDS from '../shared/bot-commands.json' with { type: 'json' }

const [, , baseUrl] = process.argv
const token = process.env.TELEGRAM_BOT_TOKEN
const secret = process.env.TELEGRAM_WEBHOOK_SECRET
if (!baseUrl || !token || !secret) {
  console.error('Kerak: TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET va sayt manzili argument sifatida')
  process.exit(1)
}
const call = async (method, body) => {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = await res.json()
  console.log(method, json.ok ? 'OK' : json)
}
await call('setWebhook', {
  url: new URL('/api/telegram/webhook', baseUrl).toString(),
  secret_token: secret,
  allowed_updates: ['message'],
  drop_pending_updates: true,
})
await call('setMyName', { name: 'Zinnuraxon Education' })
await call('setMyShortDescription', { short_description: 'Zinnuraxon Education: saytga kirish kodi va eslatmalar' })
await call('setMyDescription', {
  description: "Zinnuraxon Education: saytga kirish uchun bir martalik kod beradi va jonli darslar, muddatlar haqida eslatadi.",
})
// /api/telegram/setup bilan bir xil buyruqlar ro'yxati (shared/bot-commands.json)
await call('setMyCommands', { commands: BOT_COMMANDS.uz })
await call('setMyCommands', { commands: BOT_COMMANDS.ru, language_code: 'ru' })
