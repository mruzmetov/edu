import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { badUrlField, int, keep, safeUrl, saveLab, slugify, str } from './adminContent'

/**
 * O'qituvchi studiyasi: faqat o'ziga biriktirilgan kurslar va ularning darslari.
 * Kursni saytga chiqarish (courses.is_published) va o'qituvchini almashtirish adminda qoladi:
 * o'qituvchi yaratgan kurs qoralama bo'lib tug'iladi va admin tasdiqlagach ko'rinadi.
 */
export const teach = new Hono<AppEnv>()
teach.use('*', requireRole('teacher', 'admin'))

/** Bitta o'qituvchining kurslari soni chegarasi (tasodifiy yoki yomon niyatli to'ldirishdan himoya) */
const MAX_COURSES = 50

// ---------- Kurslar ----------
teach.get('/courses', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT c.*, (SELECT COUNT(*) FROM labs l WHERE l.course_id = c.id) AS lab_count,
            (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count
     FROM courses c WHERE c.teacher_id = ?1 ORDER BY c.created_at DESC`,
  )
    .bind(c.get('user')!.id)
    .all()
  return c.json({ data: results })
})

teach.post('/courses', async (c) => {
  const me = c.get('user')!.id
  const b = await c.req.json<Record<string, unknown>>()
  const title = str(b.title_uz, 200)
  if (!title) return c.json({ error: 'title_required' }, 400)
  const n = await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM courses WHERE teacher_id = ?1`).bind(me).first<{ n: number }>()
  if ((n?.n ?? 0) >= MAX_COURSES) return c.json({ error: 'too_many_courses' }, 409)
  const bad = badUrlField(b, 'cover_url')
  if (bad) return c.json({ error: 'invalid_url', field: bad }, 400)
  const slug = slugify(str(b.slug, 60) ?? title) || `kurs-${Date.now()}`
  // is_published har doim 0: kursni faqat admin e'lon qiladi
  const r = await c.env.DB.prepare(
    `INSERT INTO courses (slug, title_uz, title_ru, description_uz, description_ru, category, cover_url, is_published, teacher_id)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 0, ?8) RETURNING id, slug`,
  )
    .bind(slug, title, str(b.title_ru, 200), str(b.description_uz), str(b.description_ru), str(b.category, 40) ?? 'boshqa', safeUrl(b.cover_url), me)
    .first()
    .catch((e: Error) => (String(e.message).includes('UNIQUE') ? 'dup' : Promise.reject(e)))
  if (r === 'dup') return c.json({ error: 'slug_taken' }, 409)
  return c.json({ data: r }, 201)
})

teach.put('/courses/:id', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const title = str(b.title_uz, 200)
  if (!title) return c.json({ error: 'title_required' }, 400)
  const bad = badUrlField(b, 'cover_url')
  if (bad) return c.json({ error: 'invalid_url', field: bad }, 400)
  const cur = await c.env.DB.prepare(`SELECT title_ru, description_uz, description_ru FROM courses WHERE id = ?1 AND teacher_id = ?2`)
    .bind(int(c.req.param('id')), c.get('user')!.id)
    .first<Record<string, unknown>>()
  if (!cur) return c.json({ error: 'not_found' }, 404)
  // is_published va teacher_id ga tegilmaydi; yuborilmagan matn (masalan ruscha tavsif) o'zgarmaydi
  const res = await c.env.DB.prepare(
    `UPDATE courses SET title_uz = ?3, title_ru = ?4, description_uz = ?5, description_ru = ?6, category = ?7, cover_url = ?8
     WHERE id = ?1 AND teacher_id = ?2`,
  )
    .bind(int(c.req.param('id')), c.get('user')!.id, title, keep(b, 'title_ru', cur.title_ru, 200), keep(b, 'description_uz', cur.description_uz), keep(b, 'description_ru', cur.description_ru), str(b.category, 40) ?? 'boshqa', safeUrl(b.cover_url))
    .run()
  return res.meta.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})

teach.delete('/courses/:id', async (c) => {
  const id = int(c.req.param('id'))
  const course = await c.env.DB.prepare(
    `SELECT c.is_published, (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS students
     FROM courses c WHERE c.id = ?1 AND c.teacher_id = ?2`,
  )
    .bind(id, c.get('user')!.id)
    .first<{ is_published: number; students: number }>()
  if (!course) return c.json({ error: 'not_found' }, 404)
  // O'chirish darslar va o'quvchilar natijalarini ham o'chiradi: e'lon qilingan yoki o'quvchisi bor kursni faqat admin o'chiradi
  if (course.is_published) return c.json({ error: 'course_published' }, 409)
  if (course.students > 0) return c.json({ error: 'has_students' }, 409)
  await c.env.DB.prepare(`DELETE FROM courses WHERE id = ?1 AND teacher_id = ?2`).bind(id, c.get('user')!.id).run()
  return c.json({ ok: true })
})

// ---------- Darslar (laboratoriyalar) ----------
teach.get('/labs', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT l.id, l.title_uz, l.course_id, l.is_published, l.sort_order, l.youtube_id, l.presentation_url, l.updated_at,
            c.title_uz AS course_title, (SELECT COUNT(*) FROM lab_questions q WHERE q.lab_id = l.id) AS question_count
     FROM labs l JOIN courses c ON c.id = l.course_id WHERE c.teacher_id = ?1 ORDER BY l.updated_at DESC`,
  )
    .bind(c.get('user')!.id)
    .all()
  return c.json({ data: results })
})

teach.get('/labs/:id', async (c) => {
  const lab = await c.env.DB.prepare(`SELECT l.* FROM labs l JOIN courses c ON c.id = l.course_id WHERE l.id = ?1 AND c.teacher_id = ?2`)
    .bind(int(c.req.param('id')), c.get('user')!.id)
    .first<Record<string, unknown>>()
  if (!lab) return c.json({ error: 'not_found' }, 404)
  const { results: questions } = await c.env.DB.prepare(`SELECT * FROM lab_questions WHERE lab_id = ?1 ORDER BY sort_order, id`)
    .bind(lab.id)
    .all<Record<string, unknown>>()
  return c.json({
    lab: { ...lab, transcript: lab.transcript_json ? JSON.parse(lab.transcript_json as string) : [] },
    questions: questions.map((q) => ({ ...q, options: JSON.parse(q.options_json as string) })),
  })
})

teach.post('/labs', (c) => saveLab(c, null, { teacherId: c.get('user')!.id }))
teach.put('/labs/:id', (c) => saveLab(c, int(c.req.param('id')), { teacherId: c.get('user')!.id }))

teach.delete('/labs/:id', async (c) => {
  const id = int(c.req.param('id'))
  const lab = await c.env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM lab_progress p WHERE p.lab_id = l.id) AS progress
     FROM labs l JOIN courses c ON c.id = l.course_id WHERE l.id = ?1 AND c.teacher_id = ?2`,
  )
    .bind(id, c.get('user')!.id)
    .first<{ progress: number }>()
  if (!lab) return c.json({ error: 'not_found' }, 404)
  // O'quvchilar natijasi yozilgan darsni o'chirish ularning ballarini ham o'chiradi: bunday darsni faqat admin o'chiradi
  if (lab.progress > 0) return c.json({ error: 'has_progress' }, 409)
  await c.env.DB.prepare(`DELETE FROM labs WHERE id = ?1`).bind(id).run()
  return c.json({ ok: true })
})
