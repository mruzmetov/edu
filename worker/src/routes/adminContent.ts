import { Hono, type Context } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { parseTranscript, youtubeId } from '../lib/transcript'

/** Admin: kurslar, laboratoriyalar, test savollari va bannerlarni boshqarish */
export const adminContent = new Hono<AppEnv>()
adminContent.use('*', requireRole('admin'))

const str = (v: unknown, max = 5000) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const bool = (v: unknown) => (v ? 1 : 0)
const int = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : d)

function safeUrl(v: unknown): string | null {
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

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[ʻʼ'`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
}

const LEVELS = ['beginner', 'intermediate', 'advanced']

/** price, level, duration_text, outcomes_uz, outcomes_ru, section_id */
function courseExtras(b: Record<string, unknown>) {
  const level = typeof b.level === 'string' && LEVELS.includes(b.level) ? b.level : null
  const section = int(b.section_id)
  return [Math.max(0, int(b.price)), level, str(b.duration_text, 60), str(b.outcomes_uz, 4000), str(b.outcomes_ru, 4000), section > 0 ? section : null] as const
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
  const slug = slugify(str(b.slug, 60) ?? title) || `kurs-${Date.now()}`
  const r = await c.env.DB.prepare(
    `INSERT INTO courses (slug, title_uz, title_ru, description_uz, description_ru, category, cover_url, is_published, teacher_id,
                          price, level, duration_text, outcomes_uz, outcomes_ru, section_id)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15) RETURNING id, slug`,
  )
    .bind(slug, title, str(b.title_ru, 200), str(b.description_uz), str(b.description_ru), str(b.category, 40) ?? 'boshqa', safeUrl(b.cover_url), bool(b.is_published), b.teacher_id ? int(b.teacher_id) : null, ...courseExtras(b))
    .first()
    .catch((e: Error) => (String(e.message).includes('UNIQUE') ? 'dup' : Promise.reject(e)))
  if (r === 'dup') return c.json({ error: 'slug_taken' }, 409)
  return c.json({ data: r }, 201)
})

adminContent.put('/courses/:id', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const title = str(b.title_uz, 200)
  if (!title) return c.json({ error: 'title_required' }, 400)
  const res = await c.env.DB.prepare(
    `UPDATE courses SET title_uz = ?2, title_ru = ?3, description_uz = ?4, description_ru = ?5, category = ?6, cover_url = ?7, is_published = ?8, teacher_id = ?9,
            price = ?10, level = ?11, duration_text = ?12, outcomes_uz = ?13, outcomes_ru = ?14, section_id = ?15 WHERE id = ?1`,
  )
    .bind(int(c.req.param('id')), title, str(b.title_ru, 200), str(b.description_uz), str(b.description_ru), str(b.category, 40) ?? 'boshqa', safeUrl(b.cover_url), bool(b.is_published), b.teacher_id ? int(b.teacher_id) : null, ...courseExtras(b))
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

/** Yaratish va tahrirlash bitta forma bilan: savollar ro'yxati to'liq almashtiriladi */
async function saveLab(c: Context<AppEnv>, id: number | null) {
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

  const courseId = b.course_id ? int(b.course_id) : null
  const params = [
    courseId,
    title,
    str(b.title_ru, 200),
    str(b.summary_uz),
    str(b.summary_ru),
    yt,
    transcript,
    safeUrl(b.presentation_url),
    safeUrl(b.simulation_url),
    Math.min(100, Math.max(1, int(b.pass_percent, 70))),
    int(b.sort_order),
    bool(b.is_published),
    typeof b.due_at === 'string' && b.due_at && !Number.isNaN(Date.parse(b.due_at)) ? new Date(b.due_at).toISOString() : null,
    b.subject_id ? int(b.subject_id) : null,
  ]

  let labId = id
  if (labId === null) {
    const r = await c.env.DB.prepare(
      `INSERT INTO labs (course_id, title_uz, title_ru, summary_uz, summary_ru, youtube_id, transcript_json, presentation_url, simulation_url, pass_percent, sort_order, is_published, due_at, subject_id, created_by)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15) RETURNING id`,
    )
      .bind(...params, c.get('user')!.id)
      .first<{ id: number }>()
    labId = r!.id
  } else {
    const r = await c.env.DB.prepare(
      `UPDATE labs SET course_id = ?2, title_uz = ?3, title_ru = ?4, summary_uz = ?5, summary_ru = ?6, youtube_id = ?7,
         transcript_json = COALESCE(?8, transcript_json), presentation_url = ?9, simulation_url = ?10, pass_percent = ?11,
         sort_order = ?12, is_published = ?13, due_at = ?14, subject_id = ?15, updated_at = datetime('now') WHERE id = ?1`,
    )
      .bind(labId, ...params)
      .run()
    if (!r.meta.changes) return c.json({ error: 'not_found' }, 404)
  }

  if (b.questions !== undefined) {
    const stmts = [c.env.DB.prepare(`DELETE FROM lab_questions WHERE lab_id = ?1`).bind(labId)]
    qv.data.forEach((q, i) =>
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO lab_questions (lab_id, prompt_uz, prompt_ru, options_json, correct_index, explanation, sort_order) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
        ).bind(labId, str(q.prompt_uz), str(q.prompt_ru), JSON.stringify((q.options as string[]).map((o) => String(o).trim())), int(q.correct_index), str(q.explanation), i),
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

function subjectValues(b: Record<string, unknown>) {
  return [
    str(b.name_uz, 120),
    str(b.name_ru, 120),
    str(b.description_uz),
    str(b.description_ru),
    str(b.category, 60) ?? 'boshqa',
    str(b.icon, 24),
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
  const v = subjectValues(await c.req.json<Record<string, unknown>>())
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

// ---------- Sohalar va bo'limlar ----------
adminContent.get('/fields', async (c) => {
  const [f, s] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT * FROM fields ORDER BY sort_order, id`),
    c.env.DB.prepare(
      `SELECT s.*, (SELECT COUNT(*) FROM courses c WHERE c.section_id = s.id) AS course_count FROM field_sections s ORDER BY s.sort_order, s.id`,
    ),
  ])
  return c.json({ data: f.results, sections: s.results })
})

function fieldValues(b: Record<string, unknown>) {
  return [str(b.name_uz, 120), str(b.name_ru, 120), str(b.description_uz, 500), str(b.description_ru, 500), str(b.icon, 24), int(b.sort_order), b.is_active === false ? 0 : 1] as const
}

const dupOr = (e: Error) => (String(e.message).includes('UNIQUE') ? 'dup' : Promise.reject(e))

adminContent.post('/fields', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const v = fieldValues(b)
  if (!v[0]) return c.json({ error: 'title_required' }, 400)
  const slug = slugify(str(b.slug, 60) ?? v[0]) || `soha-${Date.now()}`
  const r = await c.env.DB.prepare(
    `INSERT INTO fields (name_uz, name_ru, description_uz, description_ru, icon, sort_order, is_active, slug, cover_url) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) RETURNING id`,
  )
    .bind(...v, slug, safeUrl(b.cover_url))
    .first()
    .catch(dupOr)
  if (r === 'dup') return c.json({ error: 'slug_taken' }, 409)
  return c.json({ data: r }, 201)
})

adminContent.put('/fields/:id', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const v = fieldValues(b)
  if (!v[0]) return c.json({ error: 'title_required' }, 400)
  const r = await c.env.DB.prepare(
    `UPDATE fields SET name_uz = ?2, name_ru = ?3, description_uz = ?4, description_ru = ?5, icon = ?6, sort_order = ?7, is_active = ?8, cover_url = ?9 WHERE id = ?1`,
  )
    .bind(int(c.req.param('id')), ...v, safeUrl(b.cover_url))
    .run()
  return r.meta.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})

adminContent.delete('/fields/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM fields WHERE id = ?1`).bind(int(c.req.param('id'))).run()
  return c.json({ ok: true })
})

adminContent.post('/sections', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const v = fieldValues(b)
  if (!v[0]) return c.json({ error: 'title_required' }, 400)
  const fieldId = int(b.field_id)
  if (fieldId <= 0) return c.json({ error: 'field_required' }, 400)
  const slug = slugify(str(b.slug, 60) ?? v[0]) || `bolim-${Date.now()}`
  const r = await c.env.DB.prepare(
    `INSERT INTO field_sections (name_uz, name_ru, description_uz, description_ru, icon, sort_order, is_active, slug, field_id, cover_url)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10) RETURNING id`,
  )
    .bind(...v, slug, fieldId, safeUrl(b.cover_url))
    .first()
    .catch(dupOr)
  if (r === 'dup') return c.json({ error: 'slug_taken' }, 409)
  return c.json({ data: r }, 201)
})

adminContent.put('/sections/:id', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const v = fieldValues(b)
  if (!v[0]) return c.json({ error: 'title_required' }, 400)
  const fieldId = int(b.field_id)
  if (fieldId <= 0) return c.json({ error: 'field_required' }, 400)
  const r = await c.env.DB.prepare(
    `UPDATE field_sections SET name_uz = ?2, name_ru = ?3, description_uz = ?4, description_ru = ?5, icon = ?6, sort_order = ?7, is_active = ?8, field_id = ?9, cover_url = ?10 WHERE id = ?1`,
  )
    .bind(int(c.req.param('id')), ...v, fieldId, safeUrl(b.cover_url))
    .run()
    .catch(dupOr)
  if (r === 'dup') return c.json({ error: 'slug_taken' }, 409)
  return r.meta.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})

adminContent.delete('/sections/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM field_sections WHERE id = ?1`).bind(int(c.req.param('id'))).run()
  return c.json({ ok: true })
})

// ---------- Blog ----------
const BLOG_TAGS = ['yangilik', 'yangilanish', 'maqola']

adminContent.get('/blog', async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT * FROM blog_posts ORDER BY published_at DESC`).all()
  return c.json({ data: results })
})

function blogValues(b: Record<string, unknown>) {
  const tag = typeof b.tag === 'string' && BLOG_TAGS.includes(b.tag) ? b.tag : 'yangilik'
  const when = str(b.published_at, 30)
  const published = when && !Number.isNaN(Date.parse(when)) ? new Date(when).toISOString().slice(0, 19).replace('T', ' ') : null
  return [str(b.title_ru, 200), str(b.excerpt_uz, 500), str(b.excerpt_ru, 500), str(b.body_uz, 20000), str(b.body_ru, 20000), safeUrl(b.cover_url), tag, bool(b.is_published), published] as const
}

adminContent.post('/blog', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const title = str(b.title_uz, 200)
  if (!title) return c.json({ error: 'title_required' }, 400)
  const slug = slugify(str(b.slug, 60) ?? title) || `post-${Date.now()}`
  const r = await c.env.DB.prepare(
    `INSERT INTO blog_posts (slug, title_uz, title_ru, excerpt_uz, excerpt_ru, body_uz, body_ru, cover_url, tag, is_published, published_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, COALESCE(?11, datetime('now'))) RETURNING id, slug`,
  )
    .bind(slug, title, ...blogValues(b))
    .first()
    .catch((e: Error) => (String(e.message).includes('UNIQUE') ? 'dup' : Promise.reject(e)))
  if (r === 'dup') return c.json({ error: 'slug_taken' }, 409)
  return c.json({ data: r }, 201)
})

adminContent.put('/blog/:id', async (c) => {
  const b = await c.req.json<Record<string, unknown>>()
  const title = str(b.title_uz, 200)
  if (!title) return c.json({ error: 'title_required' }, 400)
  const res = await c.env.DB.prepare(
    `UPDATE blog_posts SET title_uz = ?2, title_ru = ?3, excerpt_uz = ?4, excerpt_ru = ?5, body_uz = ?6, body_ru = ?7, cover_url = ?8, tag = ?9,
            is_published = ?10, published_at = COALESCE(?11, published_at) WHERE id = ?1`,
  )
    .bind(int(c.req.param('id')), title, ...blogValues(b))
    .run()
  return res.meta.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})

adminContent.delete('/blog/:id', async (c) => {
  await c.env.DB.prepare(`DELETE FROM blog_posts WHERE id = ?1`).bind(int(c.req.param('id'))).run()
  return c.json({ ok: true })
})

// ---------- Arizalar ----------
adminContent.get('/leads', async (c) => {
  const status = c.req.query('status')
  const { results } = await c.env.DB.prepare(
    `SELECT l.id, l.kind, l.name, l.phone, l.message, l.status, l.created_at, l.course_id, c.title_uz AS course_title, c.price AS course_price,
            u.username AS tg_username
     FROM leads l LEFT JOIN courses c ON c.id = l.course_id LEFT JOIN users u ON u.id = l.user_id
     WHERE (?1 IS NULL OR l.status = ?1) ORDER BY l.created_at DESC LIMIT 300`,
  )
    .bind(status && ['new', 'contacted', 'closed'].includes(status) ? status : null)
    .all()
  return c.json({ data: results })
})

adminContent.patch('/leads/:id', async (c) => {
  const b = await c.req.json<{ status?: string }>()
  if (!b.status || !['new', 'contacted', 'closed'].includes(b.status)) return c.json({ error: 'invalid_status' }, 400)
  const res = await c.env.DB.prepare(`UPDATE leads SET status = ?2 WHERE id = ?1`).bind(int(c.req.param('id')), b.status).run()
  return res.meta.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404)
})
