import { award } from './points'
import { certificateCode } from './learning'

/**
 * Kursdagi barcha e'lon qilingan laboratoriyalar testi topshirilgan bo'lsa, sertifikat beradi (bir marta).
 * Yangi berilgan sertifikat kodini, aks holda null qaytaradi.
 */
export async function maybeIssueCertificate(db: D1Database, userId: number, courseId: number): Promise<string | null> {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN p.test_passed_at IS NOT NULL THEN 1 ELSE 0 END) AS done,
              EXISTS (SELECT 1 FROM certificates WHERE user_id = ?1 AND course_id = ?2) AS has_cert
       FROM labs l LEFT JOIN lab_progress p ON p.lab_id = l.id AND p.user_id = ?1
       WHERE l.course_id = ?2 AND l.is_published = 1`,
    )
    .bind(userId, courseId)
    .first<{ total: number; done: number | null; has_cert: number }>()
  if (!row || row.has_cert || row.total === 0 || (row.done ?? 0) < row.total) return null

  // Kod to'qnashuvi juda kam ehtimolli, lekin baribir bir necha marta urinib ko'riladi
  for (let i = 0; i < 3; i++) {
    const code = certificateCode()
    const res = await db
      .prepare(`INSERT OR IGNORE INTO certificates (code, user_id, course_id) VALUES (?1, ?2, ?3)`)
      .bind(code, userId, courseId)
      .run()
    if (res.meta.changes) {
      await award(db, userId, 'certificate', courseId)
      return code
    }
    const exists = await db.prepare(`SELECT 1 FROM certificates WHERE user_id = ?1 AND course_id = ?2`).bind(userId, courseId).first()
    if (exists) return null
  }
  return null
}
