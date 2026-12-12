export interface Env {
  DB: D1Database
  ASSETS: Fetcher
  APP_NAME: string
  /** Bot foydalanuvchi nomi, @ belgisisiz (masalan: edu_uz_bot) */
  TELEGRAM_BOT_USERNAME: string
  /** Vergul bilan ajratilgan Telegram ID lar: shu foydalanuvchilar kirganda admin bo'ladi */
  ADMIN_TELEGRAM_IDS?: string
  // --- Maxfiy qiymatlar: `wrangler secret put` orqali ---
  TELEGRAM_BOT_TOKEN?: string
  /** Telegram webhook so'rovlarini tekshirish uchun (X-Telegram-Bot-Api-Secret-Token) */
  TELEGRAM_WEBHOOK_SECRET?: string
  /** Botga «/admin <maxfiy so'z>» yozgan foydalanuvchi admin bo'ladi (Telegram ID bilish shart emas) */
  ADMIN_CLAIM_SECRET?: string
}
