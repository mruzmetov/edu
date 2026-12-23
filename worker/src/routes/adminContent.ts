import { Hono, type Context } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { parseTranscript, youtubeId } from '../lib/transcript'

/** Admin: kurslar, laboratoriyalar, test savollari va bannerlarni boshqarish */
export const adminContent = new Hono<AppEnv>()
adminContent.use('*', requireRole('admin'))

export const str = (v: unknown, max = 5000) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
export const bool = (v: unknown) => (v ? 1 : 0)
export const int = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : d)
/** Kurs narxi so'mda: 0 yoki bo'sh = bepul (NULL) */
export const price = (v: unknown) => {
  const n = int(v)
  return n > 0 ? Math.min(n, 1_000_000_000) : null
}

export function safeUrl(v: unknown): string | null {
  const s = str(v, 2000)
  if (!s) return null
  if (s.startsWith('/')) return s
  try {
    const u = new URL(s)
    return u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

/**
 * Kiritilgan, lekin qabul qilinmaydigan havola (masalan http://) bor maydon nomi.
 * Avval bunday havola jimgina bo'sh yozilardi va forma "Saqlandi" deb ko'rsatardi.
 */
export function badUrlField(b: Record<string, unknown>, ...keys: string[]): string | null {
  return keys.find((k) => str(b[k], 2000) !== null && safeUrl(b[k]) === null) ?? null
}

/**
 * Tahrirda yuborilmagan maydon o'zgarmaydi: forma biror maydonni (masalan ruscha matnni) bilmasa,
 * saqlash uni o'chirib yubormaydi. Maydon yuborilgan bo'lsa (bo'sh bo'lsa ham) yangi qiymat yoziladi.
 */
export const keep = (b: Record<string, unknown>, key: string, current: unknown, max = 5000): string | null =>
  key in b ? str(b[key], max) : typeof current === 'string' ? current : null

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[ʻʼ'`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
}

// ---------- Kurslar ----------
adminContent.get('/teachers', async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT id, first_name, last_name FROM users WHERE role IN ('teacher', 'admin') ORDER BY first_name`).all()
  return c.json({ data: results })
})

adminContent.get('/courses', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT c.*, (SELECT COUNT(*) FROM labs l WHERE l.course_id = c.id) AS lab_count FROM courses c ORDER BY c.created_at DESC`,
  ).all()
  return c.json({ data: results })
})

adminContent.post('/courses', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const title = str(b.title_uz, 200)
  if (!title) return c.json({ error: 'title_required' }, 400)
  const bad = badUrlField(b, 'cover_url')
  if (bad) return c.json({ error: 'invalid_url', field: bad }, 400)
  const slug = slugify(str(b.slug, 60) ?? title) || `kurs-${Date.now()}`
  const r = await c.env.DB.prepare(
    `INSERT INTO courses (slug, title_uz, title_ru, description_uz, description_ru, category, cover_url, is_published, teacher_id, published_at, price)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, CASE WHEN ?8 = 1 THEN ?10 END, ?11) RETURNING id, slug`,
  )
    .bind(slug, title, str(b.title_ru, 200), str(b.description_uz), str(b.description_ru), str(b.category, 40) ?? 'boshqa', safeUrl(b.cover_url), bool(b.is_published), b.teacher_id ? int(b.teacher_id) : null, new Date().toISOString(), price(b.price))
    .first()
    .catch((e: Error) => (String(e.message).includes('UNIQUE') ? 'dup' : Promise.reject(e)))
  if (r === 'dup') return c.json({ error: 'slug_taken' }, 409)
  return c.json({ data: r }, 201)
})

adminContent.put('/courses/:id', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const title = str(b.title_uz, 200)
  if (!title) return c.json({ error: 'title_required' }, 400)
  const bad = badUrlField(b, 'cover_url')
  if (bad) return c.json({ error: 'invalid_url', field: bad }, 400)
  const cur = await c.env.DB.prepare(`SELECT title_ru, description_uz, description_ru FROM courses WHERE id = ?1`).bind(int(c.req.param('id'))).first<Record<string, unknown>>()
  if (!cur) return c.json({ error: 'not_found' }, 404)
  const res = await c.env.DB.prepare(
    `UPDATE courses SET title_uz = ?2, title_ru = ?3, description_uz = ?4, description_ru = ?5, category = ?6, cover_url = ?7, teacher_id = ?9,
       -- qoralamadan e'longa o'tgan payt yoziladi: o'qituvchiga "tasdiqlandi" bildirishnomasi shu vaqtga qaraydi
       published_at = CASE WHEN ?8 = 1 AND is_published = 0 THEN ?10 WHEN ?8 = 0 THEN NULL ELSE published_at END,
       is_published = ?8, price = ?11
     WHERE id = ?1`,
  )
    .bind(int(c.req.param('id')), title, keep(b, 'title_ru', cur.title_ru, 200), keep(b, 'description_uz', cur.description_uz), keep(b, 'description_ru', cur.description_ru), str(b.category, 40) ?? 'boshqa', safeUrl(b.cover_url), bool(b.is_published), b.teacher_id ? int(b.teacher_id) : null, new Date().toISOString(), price(b.price))
    .run()
  return res.meta.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})

adminContent.delete('/courses/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM courses WHERE id = ?1`).bind(int(c.req.param('id'))).run()
  return c.json({ ok: true })
})

// ---------- Laboratoriyalar ----------
adminContent.get('/labs', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT l.id, l.title_uz, l.course_id, l.is_published, l.sort_order, l.youtube_id, l.presentation_url, l.updated_at,
            COALESCE(c.title_uz, s.name_uz) AS course_title, (SELECT COUNT(*) FROM lab_questions q WHERE q.lab_id = l.id) AS question_count
     FROM labs l LEFT JOIN courses c ON c.id = l.course_id LEFT JOIN attestation_subjects s ON s.id = l.subject_id ORDER BY l.updated_at DESC`,
  ).all()
  return c.json({ data: results })
})

adminContent.get('/labs/:id', async (c) => {
  const lab = await c.env.DB.prepare(`SELECT * FROM labs WHERE id = ?1`).bind(int(c.req.param('id'))).first<Record<string, unknown>>()
  if (!lab) return c.json({ error: 'not_found' }, 404)
  const { results: questions } = await c.env.DB.prepare(`SELECT * FROM lab_questions WHERE lab_id = ?1 ORDER BY sort_order, id`)
    .bind(lab.id)
    .all<Record<string, unknown>>()
  return c.json({
    lab: { ...lab, transcript: lab.transcript_json ? JSON.parse(lab.transcript_json as string) : [] },
    questions: questions.map((q) => ({ ...q, options: JSON.parse(q.options_json as string) })),
  })
})

interface QuestionInput {
  prompt_uz?: unknown
  prompt_ru?: unknown
  options?: unknown
  correct_index?: unknown
  explanation?: unknown
}

function validateQuestions(input: unknown): { ok: true; data: QuestionInput[] } | { ok: false; error: string } {
  if (input === undefined) return { ok: true, data: [] }
  if (!Array.isArray(input) || input.length > 100) return { ok: false, error: 'invalid_questions' }
  for (const q of input as QuestionInput[]) {
    const opts = q.options
    if (!str(q.prompt_uz)) return { ok: false, error: 'question_prompt_required' }
    if (!Array.isArray(opts) || opts.length < 2 || opts.length > 8 || opts.some((o) => !str(o, 500))) {
      return { ok: false, error: 'question_options_invalid' }
    }
    const ci = int(q.correct_index, -1)
    if (ci < 0 || ci >= opts.length) return { ok: false, error: 'question_correct_invalid' }
  }
  return { ok: true, data: input as QuestionInput[] }
}

/**
 * Yaratish va tahrirlash bitta forma bilan: savollar ro'yxati to'liq almashtiriladi.
 * scope berilsa (o'qituvchi): dars faqat o'z kursiga tegishli bo'la oladi va attestatsiya faniga biriktirilmaydi.
 */
export async function saveLab(c: Context<AppEnv>, id: number | null, scope?: { teacherId: number }) {
  const b = await c.req.json<Record<string, unknown>>()
  const title = str(b.title_uz, 200)
  if (!title) return c.json({ error: 'title_required' }, 400)

  let yt: string | null = null
  if (str(b.youtube)) {
    yt = youtubeId(str(b.youtube)!)
    if (!yt) return c.json({ error: 'invalid_youtube' }, 400)
  }
  // Transkripsiya: VTT/SRT matni yoki tayyor JSON
  let transcript: string | null = null
  if (typeof b.transcript_text === 'string' && b.transcript_text.trim()) {
    const cues = parseTranscript(b.transcript_text.slice(0, 500_000))
    if (cues.length === 0) return c.json({ error: 'invalid_transcript' }, 400)
    transcript = JSON.stringify(cues)
  } else if (Array.isArray(b.transcript)) {
    transcript = JSON.stringify(b.transcript)
  }
  const qv = validateQuestions(b.questions)
  if (!qv.ok) return c.json({ error: qv.error }, 400)
  const bad = badUrlField(b, 'presentation_url', 'simulation_url')
  if (bad) return c.json({ error: 'invalid_url', field: bad }, 400)

  const courseId = b.course_id ? int(b.course_id) : null
  if (scope) {
    if (!courseId) return c.json({ error: 'course_required' }, 400)
    const own = await c.env.DB.prepare(`SELECT 1 FROM courses WHERE id = ?1 AND teacher_id = ?2`).bind(courseId, scope.teacherId).first()
    if (!own) return c.json({ error: 'forbidden' }, 403)
    if (id !== null) {
      // Tahrirlanayotgan dars ham hozir o'z kursida bo'lishi kerak: birovning darsini o'ziga ko'chirib bo'lmaydi
      const mine = await c.env.DB.prepare(`SELECT 1 FROM labs l JOIN courses k ON k.id = l.course_id WHERE l.id = ?1 AND k.teacher_id = ?2`)
        .bind(id, scope.teacherId)
        .first()
      if (!mine) return c.json({ error: 'not_found' }, 404)
    }
  }
  const cur =
    id === null
      ? null
      : await c.env.DB.prepare(`SELECT course_id, title_ru, summary_uz, summary_ru, is_free_preview FROM labs WHERE id = ?1`).bind(id).first<Record<string, unknown>>()
  if (id !== null && !cur) return c.json({ error: 'not_found' }, 404)

  // Bepul tanishuv darsi (pullik kursda to'lovsiz ochiq dars) tartib raqami bilan emas, alohida belgi bilan aniqlanadi.
  // Belgini faqat admin o'zgartiradi: o'qituvchi darslar tartibini almashtirib pullik darsni bepul qilib qo'ya olmaydi.
  // Kursning birinchi yaratilgan darsi o'zi tanishuv darsi bo'ladi; dars boshqa kursga ko'chsa belgi olinadi.
  let freePreview: number
  if (!scope && 'is_free_preview' in b) freePreview = bool(b.is_free_preview)
  else if (cur) freePreview = cur.course_id === courseId ? Number(cur.is_free_preview) || 0 : 0
  else freePreview = courseId && !(await c.env.DB.prepare(`SELECT 1 FROM labs WHERE course_id = ?1 LIMIT 1`).bind(courseId).first()) ? 1 : 0

  const params = [
    courseId,
    title,
    keep(b, 'title_ru', cur?.title_ru, 200),
    keep(b, 'summary_uz', cur?.summary_uz),
    keep(b, 'summary_ru', cur?.summary_ru),
    yt,
    transcript,
    safeUrl(b.presentation_url),
    safeUrl(b.simulation_url),
    Math.min(100, Math.max(1, int(b.pass_percent, 70))),
    int(b.sort_order),
    bool(b.is_published),
    typeof b.due_at === 'string' && b.due_at && !Number.isNaN(Date.parse(b.due_at)) ? new Date(b.due_at).toISOString() : null,
    !scope && b.subject_id ? int(b.subject_id) : null,
    freePreview,
  ]

  let labId = id
  if (labId === null) {
    const r = await c.env.DB.prepare(
      `INSERT INTO labs (course_id, title_uz, title_ru, summary_uz, summary_ru, youtube_id, transcript_json, presentation_url, simulation_url, pass_percent, sort_order, is_published, due_at, subject_id, is_free_preview, created_by)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16) RETURNING id`,
    )
      .bind(...params, c.get('user')!.id)
      .first<{ id: number }>()
    labId = r!.id
  } else {
    const r = await c.env.DB.prepare(
      `UPDATE labs SET course_id = ?2, title_uz = ?3, title_ru = ?4, summary_uz = ?5, summary_ru = ?6, youtube_id = ?7,
         transcript_json = COALESCE(?8, transcript_json), presentation_url = ?9, simulation_url = ?10, pass_percent = ?11,
         sort_order = ?12, is_published = ?13, due_at = ?14, subject_id = ?15, is_free_preview = ?16, updated_at = datetime('now') WHERE id = ?1`,
    )
      .bind(labId, ...params)
      .run()
    if (!r.meta.changes) return c.json({ error: 'not_found' }, 404)
  }

  if (b.questions !== undefined) {
    const { results: old } = await c.env.DB.prepare(`SELECT prompt_uz, prompt_ru FROM lab_questions WHERE lab_id = ?1`).bind(labId).all<{ prompt_uz: string; prompt_ru: string | null }>()
    const oldRu = new Map(old.map((q) => [q.prompt_uz, q.prompt_ru]))
    const promptRu = (q: QuestionInput) => ('prompt_ru' in q ? str(q.prompt_ru) : (oldRu.get(str(q.prompt_uz)!) ?? null))
    const stmts = [c.env.DB.prepare(`DELETE FROM lab_questions WHERE lab_id = ?1`).bind(labId)]
    qv.data.forEach((q, i) =>
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO lab_questions (lab_id, prompt_uz, prompt_ru, options_json, correct_index, explanation, sort_order) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
        ).bind(labId, str(q.prompt_uz), promptRu(q), JSON.stringify((q.options as string[]).map((o) => String(o).trim())), int(q.correct_index), str(q.explanation), i),
      ),
    )
    await c.env.DB.batch(stmts)
  }
  return c.json({ data: { id: labId } }, id === null ? 201 : 200)
}

adminContent.post('/labs', (c) => saveLab(c, null))
adminContent.put('/labs/:id', (c) => saveLab(c, int(c.req.param('id'))))
adminContent.delete('/labs/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM labs WHERE id = ?1`).bind(int(c.req.param('id'))).run()
  return c.json({ ok: true })
})

// ---------- Bannerlar ----------
adminContent.get('/banners', async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT * FROM banners ORDER BY placement, sort_order, id`).all()
  return c.json({ data: results })
})

adminContent.post('/banners', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const title = str(b.title_uz, 300)
  if (!title) return c.json({ error: 'title_required' }, 400)
  const bad = badUrlField(b, 'link_url', 'image_url')
  if (bad) return c.json({ error: 'invalid_url', field: bad }, 400)
  const r = await c.env.DB.prepare(
    `INSERT INTO banners (placement, badge_uz, badge_ru, title_uz, title_ru, subtitle_uz, subtitle_ru, cta_uz, cta_ru, link_url, image_url, sort_order, is_active)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13) RETURNING id`,
  )
    .bind(b.placement === 'login' ? 'login' : 'hero', str(b.badge_uz, 60), str(b.badge_ru, 60), title, str(b.title_ru, 300), str(b.subtitle_uz, 500), str(b.subtitle_ru, 500), str(b.cta_uz, 60), str(b.cta_ru, 60), safeUrl(b.link_url), safeUrl(b.image_url), int(b.sort_order), b.is_active === false ? 0 : 1)
    .first()
  return c.json({ data: r }, 201)
})

adminContent.put('/banners/:id', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const title = str(b.title_uz, 300)
  if (!title) return c.json({ error: 'title_required' }, 400)
  const bad = badUrlField(b, 'link_url', 'image_url')
  if (bad) return c.json({ error: 'invalid_url', field: bad }, 400)
  const r = await c.env.DB.prepare(
    `UPDATE banners SET placement = ?2, badge_uz = ?3, badge_ru = ?4, title_uz = ?5, title_ru = ?6, subtitle_uz = ?7, subtitle_ru = ?8,
       cta_uz = ?9, cta_ru = ?10, link_url = ?11, image_url = ?12, sort_order = ?13, is_active = ?14 WHERE id = ?1`,
  )
    .bind(int(c.req.param('id')), b.placement === 'login' ? 'login' : 'hero', str(b.badge_uz, 60), str(b.badge_ru, 60), title, str(b.title_ru, 300), str(b.subtitle_uz, 500), str(b.subtitle_ru, 500), str(b.cta_uz, 60), str(b.cta_ru, 60), safeUrl(b.link_url), safeUrl(b.image_url), int(b.sort_order), bool(b.is_active))
    .run()
  return r.meta.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})

adminContent.delete('/banners/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM banners WHERE id = ?1`).bind(int(c.req.param('id'))).run()
  return c.json({ ok: true })
})

// ---------- Attestatsiya fanlari ----------
adminContent.get('/subjects', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT s.*, (SELECT COUNT(*) FROM labs l WHERE l.subject_id = s.id) AS lab_count FROM attestation_subjects s ORDER BY s.sort_order, s.id`,
  ).all()
  return c.json({ data: results })
})

function subjectValues(b: Record<string, unknown>, cur: Record<string, unknown> = {}) {
  return [
    str(b.name_uz, 120),
    keep(b, 'name_ru', cur.name_ru, 120),
    keep(b, 'description_uz', cur.description_uz),
    keep(b, 'description_ru', cur.description_ru),
    str(b.category, 60) ?? 'boshqa',
    str(b.icon, 8),
    int(b.sort_order),
    b.is_active === false ? 0 : 1,
  ] as const
}

adminContent.post('/subjects', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const v = subjectValues(b)
  if (!v[0]) return c.json({ error: 'title_required' }, 400)
  const slug = slugify(str(b.slug, 60) ?? v[0]) || `fan-${Date.now()}`
  const r = await c.env.DB.prepare(
    `INSERT INTO attestation_subjects (name_uz, name_ru, description_uz, description_ru, category, icon, sort_order, is_active, slug)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) RETURNING id`,
  )
    .bind(...v, slug)
    .first()
    .catch((e: Error) => (String(e.message).includes('UNIQUE') ? 'dup' : Promise.reject(e)))
  if (r === 'dup') return c.json({ error: 'slug_taken' }, 409)
  return c.json({ data: r }, 201)
})

adminContent.put('/subjects/:id', async (c) => {
  const cur = await c.env.DB.prepare(`SELECT name_ru, description_uz, description_ru FROM attestation_subjects WHERE id = ?1`).bind(int(c.req.param('id'))).first<Record<string, unknown>>()
  if (!cur) return c.json({ error: 'not_found' }, 404)
  const v = subjectValues(await c.req.json<Record<string, unknown>>(), cur)
  if (!v[0]) return c.json({ error: 'title_required' }, 400)
  const r = await c.env.DB.prepare(
    `UPDATE attestation_subjects SET name_uz = ?2, name_ru = ?3, description_uz = ?4, description_ru = ?5, category = ?6, icon = ?7, sort_order = ?8, is_active = ?9 WHERE id = ?1`,
  )
    .bind(int(c.req.param('id')), ...v)
    .run()
  return r.meta.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})

adminContent.delete('/subjects/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM attestation_subjects WHERE id = ?1`).bind(int(c.req.param('id'))).run()
  return c.json({ ok: true })
})
