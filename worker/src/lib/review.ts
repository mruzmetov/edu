/**
 * Kurs va darslarni tekshiruvdan o'tkazish (o'qituvchi yuboradi, admin tasdiqlaydi yoki izoh bilan qaytaradi).
 * Saytda ko'rinishni is_published belgilaydi; review_status faqat jarayonni yuritadi:
 *   kurs:  draft -> review -> returned | approved
 *   dars:  NULL  -> review -> returned | NULL (tasdiqlangach is_published = 1, approved_at yoziladi)
 */
export const COURSE_REVIEW = ['draft', 'review', 'returned', 'approved'] as const

export const cleanNote = (v: unknown) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, 600) : '')

/** Kursda o'quvchiga ko'rsatishga tayyor (e'lon qilishga belgilangan) dars bormi */
export async function hasReadyLab(db: D1Database, courseId: number): Promise<boolean> {
  return !!(await db.prepare(`SELECT 1 FROM labs WHERE course_id = ?1 AND is_published = 1 LIMIT 1`).bind(courseId).first())
}

/** Kurs e'lon qilinganda uning tayyor darslari ham tasdiqlangan hisoblanadi */
export async function approveCourseLabs(db: D1Database, courseId: number, at: string) {
  await db
    .prepare(`UPDATE labs SET approved_at = COALESCE(approved_at, ?2), review_status = NULL, review_note = NULL WHERE course_id = ?1 AND is_published = 1`)
    .bind(courseId, at)
    .run()
}

/** Darsda o'quvchi ko'radigan narsa bormi: video, slayd, simulyatsiya, mashq yoki test */
export async function labHasContent(db: D1Database, labId: number): Promise<boolean> {
  const r = await db
    .prepare(
      `SELECT (youtube_id IS NOT NULL OR presentation_url IS NOT NULL OR simulation_url IS NOT NULL OR practice_json IS NOT NULL
               OR EXISTS (SELECT 1 FROM lab_questions q WHERE q.lab_id = labs.id)) AS ok FROM labs WHERE id = ?1`,
    )
    .bind(labId)
    .first<{ ok: number }>()
  return !!r?.ok
}

/** SQLite LIKE faqat lotin harflarida katta-kichikni farqlamaydi: kirill uchun so'rovning bir necha yozilishi sinaladi */
export function caseVariants(q: string): string[] {
  const lower = q.toLocaleLowerCase()
  const title = lower.replace(/(^|[\s-])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase())
  return [...new Set([q, lower, q.toLocaleUpperCase(), title])]
}

/** LIKE uchun: foydalanuvchi yozgan % va _ oddiy belgi bo'lib qoladi (ESCAPE '\' bilan ishlatiladi) */
export const likeEscape = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`)
