export interface Env {
  DB: D1Database
  /** Workers AI: saytdagi AI yordamchi. Ulanmagan bo'lsa, chat operator va telefon raqamini taklif qiladi */
  AI?: { run(model: string, input: unknown): Promise<unknown> }
  ASSETS: Fetcher
  APP_NAME: string
  /** Bot foydalanuvchi nomi, @ belgisisiz (masalan: edu_uz_bot) */
  TELEGRAM_BOT_USERNAME: string
  /** Vergul bilan ajratilgan Telegram ID lar: shu foydalanuvchilar kirganda admin bo'ladi */
  ADMIN_TELEGRAM_IDS?: string
  /** Telegram kanal (@username yoki -100... ID). Bot kanalda admin bo'lsa, «Hamma uchun» tadbirlar kanalga bitta post bo'lib chiqadi */
  TELEGRAM_CHANNEL_ID?: string
  /** admin.trymerge.uz bergan bir martalik ruxsatni tekshiradi (GET /api/auth/trymerge). Ulanmasa — faqat Telegram orqali kirish */
  TRYMERGE?: { redeem(project: string, token: string): Promise<boolean> }
  // --- Maxfiy qiymatlar: `wrangler secret put` orqali ---
  TELEGRAM_BOT_TOKEN?: string
  /** Telegram webhook so'rovlarini tekshirish uchun (X-Telegram-Bot-Api-Secret-Token) */
  TELEGRAM_WEBHOOK_SECRET?: string
}
