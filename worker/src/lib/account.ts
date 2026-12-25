/**
 * Hisobni o'chirish (profil sahifasidan, faqat o'quvchi).
 *
 * To'lov yozuvi bo'lmasa foydalanuvchi butunlay o'chiriladi: sessiyalar, kurslarga yozilish, natijalar, ballar,
 * sertifikatlar, chat va rasm u bilan birga o'chadi (ON DELETE CASCADE).
 *
 * To'lov yozuvi bo'lsa (course_payments) qator saqlanadi, chunki to'lov jurnali hisobot va nizolar uchun kerak:
 * shaxsiy ma'lumotlar (ism, username, telefon, rasm, Telegram ID) tozalanadi, o'qish ma'lumotlari o'chiriladi.
 * Ikkala holatda ham shu Telegram hisobi bilan keyin qayta kirilsa, yangi bo'sh hisob ochiladi.
 */
export type DeleteResult = 'deleted' | 'anonymized'

export const DELETED_NAME = "O'chirilgan hisob"

export async function deleteAccount(db: D1Database, userId: number): Promise<DeleteResult> {
  const user = await db.prepare(`SELECT telegram_id FROM users WHERE id = ?1`).bind(userId).first<{ telegram_id: number }>()
  if (!user) return 'deleted'
  const paid = await db.prepare(`SELECT 1 FROM course_payments WHERE user_id = ?1 LIMIT 1`).bind(userId).first()
  // Foydalanuvchiga tashqi kalitsiz bog'langan yozuvlar
  const loose = [
    db.prepare(`DELETE FROM reminder_log WHERE user_id = ?1`).bind(userId),
    db.prepare(`DELETE FROM login_requests WHERE telegram_id = ?1`).bind(user.telegram_id),
  ]
  if (!paid) {
    await db.batch([...loose, db.prepare(`DELETE FROM users WHERE id = ?1`).bind(userId)])
    return 'deleted'
  }
  const owned = ['sessions', 'enrollments', 'lab_progress', 'practice_results', 'points_ledger', 'user_activity', 'certificates', 'user_photos', 'chat_threads']
  await db.batch([
    ...loose,
    ...owned.map((table) => db.prepare(`DELETE FROM ${table} WHERE user_id = ?1`).bind(userId)),
    // Telegram ID bo'shatiladi (manfiy id takrorlanmaydi): shu odam qayta kirsa yangi hisob ochiladi
    db
      .prepare(
        `UPDATE users SET telegram_id = -id, first_name = ?2, last_name = NULL, username = NULL, phone = NULL,
                photo_v = NULL, photo_checked_at = NULL, is_blocked = 1, reminders_off = 1, name_edited = 1
         WHERE id = ?1`,
      )
      .bind(userId, DELETED_NAME),
  ])
  return 'anonymized'
}
