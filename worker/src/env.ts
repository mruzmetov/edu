export interface Env {
  DB: D1Database
  ASSETS: Fetcher
  APP_NAME: string
  /** Bot foydalanuvchi nomi, @ belgisisiz (masalan: edu_uz_bot) */
  TELEGRAM_BOT_USERNAME: string
  /** Vergul bilan ajratilgan Telegram ID lar: shu foydalanuvchilar kirganda admin bo'ladi */
  ADMIN_TELEGRAM_IDS?: string
  /** Telegram kanal (@username yoki -100... ID). Bot kanalda admin bo'lsa, «Hamma uchun» tadbirlar kanalga bitta post bo'lib chiqadi */
  TELEGRAM_CHANNEL_ID?: string
  // --- Maxfiy qiymatlar: `wrangler secret put` orqali ---
  TELEGRAM_BOT_TOKEN?: string
  /** Telegram webhook so'rovlarini tekshirish uchun (X-Telegram-Bot-Api-Secret-Token) */
  TELEGRAM_WEBHOOK_SECRET?: string
}
