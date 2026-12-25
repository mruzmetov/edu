import type { Env } from './env'
import { purgeExpiredSessions } from './lib/session'
import { RESULT_TTL_DAYS } from './lib/practice'

/**
 * Eskirgan yozuvlarni tozalash (cron, soatiga bir marta): muddati o'tgan sessiyalar,
 * bir kundan eski kirish so'rovlari, bir haftadan eski mehmon chat hisoblagichlari va 180 kundan eski mashq natijalari
 * (darsning eng yaxshi natijasi lab_progress da qoladi).
 * force: vaqtga qaramay bajaradi (testlar uchun).
 */
export async function cleanup(env: Env, now = new Date(), force = false): Promise<{ sessions: number; logins: number; guests: number; practice: number } | null> {
  // Cron har 10 daqiqada ishlaydi; tozalash soatning birinchi ishga tushishida yetarli
  if (!force && now.getUTCMinutes() >= 10) return null
  const db = env.DB
  const sessions = await purgeExpiredSessions(db, now)
  const logins = await db.prepare(`DELETE FROM login_requests WHERE expires_at < ?1`).bind(new Date(now.getTime() - 86_400_000).toISOString()).run()
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000).toISOString().slice(0, 10)
  const guests = await db.prepare(`DELETE FROM chat_guest_usage WHERE day < ?1`).bind(weekAgo).run()
  const practice = await db.prepare(`DELETE FROM practice_results WHERE created_at < datetime(?1, '-${RESULT_TTL_DAYS} days')`).bind(now.toISOString()).run()
  return { sessions, logins: logins.meta.changes ?? 0, guests: guests.meta.changes ?? 0, practice: practice.meta.changes ?? 0 }
}
