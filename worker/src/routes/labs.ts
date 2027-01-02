import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { localized, pickLocale } from '../lib/locale'
import { award, levelFor, scoreTest } from '../lib/points'
import { tashkentDay } from '../lib/gamification'
import { addDays } from '../lib/learning'
import { hasCourseAccess, isStaffOf, priceOf } from '../lib/access'
import { blockingLab } from '../lib/progress'
import { practiceRevision, readPractice, scorePractice, type PracticeResult } from '../../../shared/practice'
import { saveResult } from '../lib/practice'
import { attemptLeftSec, GRACE_SEC, QUESTION_SEC, testLimitSec } from '../../../shared/quiz'
import { answersInOrder, retryAt, shuffle, testRevision, viewWaitSec, type ViewPart } from '../lib/testGuard'

export const labs = new Hono<AppEnv>()
labs.use('*', requireRole())

type Viewer = { id: number; role: 'student' | 'teacher' | 'admin' }

/**
 * O'quvchiga dars faqat e'lon qilingan bo'lsa va (kursga tegishli bo'lsa) kursi ham e'lon qilingan bo'lsa ko'rinadi:
 * admin tasdiqlamagan kursning darsi to'g'ridan-to'g'ri havola bilan ham ochilmaydi.
 * Kurs saytdan olingan bo'lsa, unga yozilgan o'quvchi uchun arxiv sifatida ochiq qoladi (to'lagan kirishini yo'qotmaydi).
 * preview: admin hammasini, o'qituvchi o'z kursining darslarini e'lon qilinmagan holida ham ko'ra oladi.
 */
async function loadLab(db: D1Database, id: number, user: Viewer, opts: { preview?: boolean } = {}) {
  const lab = await db
    .prepare(
      `SELECT l.*, k.is_published AS course_published, k.teacher_id AS course_teacher_id, k.price AS course_price, k.slug AS course_slug, s.is_active AS subject_active
       FROM labs l LEFT JOIN courses k ON k.id = l.course_id LEFT JOIN attestation_subjects s ON s.id = l.subject_id WHERE l.id = ?1`,
    )
    .bind(id)
    .first<Record<string, unknown>>()
  if (!lab) return null
  if (opts.preview && (user.role === 'admin' || (user.role === 'teacher' && lab.course_teacher_id === user.id))) return lab
  if (!lab.is_published) return null
  // Kursga ham, faol fanga ham biriktirilmagan dars hech qayerda ko'rinmaydi: havola orqali ham ochilmaydi
  if (lab.course_id == null) return lab.subject_active ? lab : null
  if (lab.course_published) return lab
  const enrolled = await db.prepare(`SELECT 1 FROM enrollments WHERE user_id = ?1 AND course_id = ?2`).bind(user.id, lab.course_id).first()
  return enrolled ? lab : null
}

/**
 * Amal (bosqichni yakunlash, test topshirish) uchun dars. O'quvchiga ko'rinmaydigan darsni admin yoki kurs muallifi
 * sinov rejimida ochadi (trial): hammasi ishlaydi, lekin natija, urinish va XP yozilmaydi.
 */
async function loadForAction(db: D1Database, id: number, user: Viewer) {
  const lab = await loadLab(db, id, user)
  if (lab) return { lab, trial: false }
  const draft = await loadLab(db, id, user, { preview: true })
  return draft ? { lab: draft, trial: true } : null
}

const courseOf = (lab: Record<string, unknown>) => ({ id: lab.course_id, price: lab.course_price, teacher_id: lab.course_teacher_id })

/** Pullik kurs darsi: kirish ochilmagan bo'lsa faqat "bepul tanishuv" deb belgilangan dars ochiq */
async function paidLocked(db: D1Database, lab: Record<string, unknown>, user: Viewer): Promise<boolean> {
  if (lab.course_id == null) return false
  if (await hasCourseAccess(db, user, courseOf(lab))) return false
  return !lab.is_free_preview
}

/**
 * Kurs darslari ketma-ket ochiladi: oldingi darsdan o'tilmaguncha keyingisi yopiq (o'sha oldingi dars qaytadi).
 * Admin va kurs muallifiga hammasi ochiq; pullik kursning bepul tanishuv darsi ham doim ochiq.
 */
async function sequenceLocked(db: D1Database, lab: Record<string, unknown>, user: Viewer) {
  const course = courseOf(lab)
  if (lab.course_id == null || isStaffOf(user, course) || (priceOf(course) > 0 && lab.is_free_preview)) return null
  return blockingLab(db, user.id, { id: lab.id, course_id: lab.course_id, sort_order: lab.sort_order })
}

/**
 * Bepul kursning darsini ochgan o'quvchi kursga o'zi yoziladi: kurs "Mening kurslarim"da ko'rinadi
 * va sertifikat yozilmagan kurs uchun berilib qolmaydi. Pullik kursga faqat admin yozadi.
 */
async function autoEnroll(db: D1Database, lab: Record<string, unknown>, user: Viewer) {
  if (lab.course_id == null || !lab.course_published) return
  const course = courseOf(lab)
  if (priceOf(course) > 0 || isStaffOf(user, course)) return
  await db.prepare(`INSERT OR IGNORE INTO enrollments (user_id, course_id) VALUES (?1, ?2)`).bind(user.id, lab.course_id).run()
}

const PART_COLUMN = { video: 'video_done_at', slides: 'slides_done_at', sim: 'sim_done_at' } as const
const PART_SOURCE = { video: 'lab_video', slides: 'lab_slides', sim: 'lab_sim' } as const
const PART_FIELD = { video: 'youtube_id', slides: 'presentation_url', sim: 'simulation_url' } as const
const isViewPart = (v: unknown): v is ViewPart => v === 'video' || v === 'slides' || v === 'sim'

/** Darsni ochgan vaqtni bir marta yozadi (keyingi ochishlar uni o'zgartirmaydi) */
async function markOpened(db: D1Database, userId: number, labId: number, now = new Date()) {
  await db
    .prepare(
      `INSERT INTO lab_progress (user_id, lab_id, opened_at) VALUES (?1, ?2, ?3)
       ON CONFLICT (user_id, lab_id) DO UPDATE SET opened_at = COALESCE(lab_progress.opened_at, excluded.opened_at)`,
    )
    .bind(userId, labId, now.toISOString())
    .run()
}

async function touchProgress(db: D1Database, userId: number, labId: number, column: (typeof PART_COLUMN)[ViewPart]) {
  await db
    .prepare(
      `INSERT INTO lab_progress (user_id, lab_id, ${column}) VALUES (?1, ?2, datetime('now'))
       ON CONFLICT (user_id, lab_id) DO UPDATE SET ${column} = COALESCE(${column}, datetime('now')), updated_at = datetime('now')`,
    )
    .bind(userId, labId)
    .run()
}

async function totalXp(db: D1Database, userId: number) {
  const r = await db.prepare(`SELECT COALESCE(SUM(points), 0) AS xp FROM points_ledger WHERE user_id = ?1`).bind(userId).first<{ xp: number }>()
  return levelFor(r?.xp ?? 0)
}

labs.get('/:id', async (c) => {
  const user = c.get('user')!
  const locale = pickLocale(c.req.query('lang'))
  const found = await loadForAction(c.env.DB, Number(c.req.param('id')), user)
  if (!found) return c.json({ error: 'not_found' }, 404)
  const { lab, trial } = found
  if (await paidLocked(c.env.DB, lab, user)) return c.json({ error: 'payment_required', courseId: lab.course_id, courseSlug: lab.course_slug }, 402)
  const need = trial ? null : await sequenceLocked(c.env.DB, lab, user)
  if (need) return c.json({ error: 'lesson_locked', courseSlug: lab.course_slug, need: { id: need.id, title: localized(need, 'title', locale) } }, 403)
  if (!trial) await autoEnroll(c.env.DB, lab, user)

  const [{ results: qs }, progress, course, subject, next] = await Promise.all([
    c.env.DB.prepare(`SELECT id, prompt_uz, prompt_ru, options_json, options_ru_json, correct_index FROM lab_questions WHERE lab_id = ?1 ORDER BY sort_order, id`)
      .bind(lab.id)
      .all<Record<string, unknown>>(),
    c.env.DB.prepare(`SELECT * FROM lab_progress WHERE user_id = ?1 AND lab_id = ?2`).bind(user.id, lab.id).first<Record<string, unknown>>(),
    lab.course_id
      ? c.env.DB.prepare(`SELECT slug, title_uz, title_ru FROM courses WHERE id = ?1`).bind(lab.course_id).first<Record<string, unknown>>()
      : Promise.resolve(null),
    lab.subject_id
      ? c.env.DB.prepare(`SELECT slug, name_uz, name_ru FROM attestation_subjects WHERE id = ?1`).bind(lab.subject_id).first<Record<string, unknown>>()
      : Promise.resolve(null),
    // Kursdagi keyingi dars: mashq tugagach kurs sahifasiga qaytmasdan davom etish uchun
    lab.course_id
      ? c.env.DB.prepare(
          `SELECT id, title_uz, title_ru FROM labs WHERE course_id = ?1 AND is_published = 1 AND (sort_order, id) > (?2, ?3) ORDER BY sort_order, id LIMIT 1`,
        )
          .bind(lab.course_id, lab.sort_order, lab.id)
          .first<Record<string, unknown>>()
      : Promise.resolve(null),
  ])

  // XP tekshiruvi uchun: dars birinchi marta ochilgan vaqt (sinov rejimida yozilmaydi)
  if (!trial && !progress?.opened_at) await markOpened(c.env.DB, user.id, lab.id as number)
  // Test tarkibi belgisi: aralashtirishdan oldin, bazadagi tartibda hisoblanadi
  const testRev = testRevision(qs as unknown as { id: number; correct_index: number; options_json: unknown }[])

  // shuffle=1: savollar va variantlar har ochilishda aralashadi; javob savol id si va variantning asl indeksi bilan yuboriladi.
  // Belgisiz so'rov (eski mijoz) avvalgi tartibni oladi, chunki u javobni tartib bo'yicha yuboradi.
  const mix = c.req.query('shuffle') === '1'
  const questions = qs.map((q) => {
    const base = JSON.parse(q.options_json as string) as string[]
    // Ruscha variantlar bo'lsa va soni mos kelsa ishlatiladi; bo'sh qolgan variant o'zbekchasi bilan to'ldiriladi
    const ru = locale === 'ru' && typeof q.options_ru_json === 'string' ? (JSON.parse(q.options_ru_json) as unknown) : null
    const options = Array.isArray(ru) && ru.length === base.length ? base.map((o, i) => (typeof ru[i] === 'string' && ru[i] ? (ru[i] as string) : o)) : base
    const optionIds = options.map((_, i) => i)
    if (mix) shuffle(optionIds)
    return { id: q.id, prompt: localized(q, 'prompt', locale), options: optionIds.map((i) => options[i]), optionIds }
  })
  if (mix) shuffle(questions)
  const practice = readPractice(lab.practice_json)

  return c.json({
    lab: {
      id: lab.id,
      title: localized(lab, 'title', locale),
      summary: localized(lab, 'summary', locale),
      youtubeId: lab.youtube_id,
      transcript: lab.transcript_json ? JSON.parse(lab.transcript_json as string) : [],
      presentationUrl: lab.presentation_url,
      simulationUrl: lab.simulation_url,
      passPercent: lab.pass_percent,
      course: course ? { slug: course.slug, title: localized(course, 'title', locale) } : null,
      subject: subject ? { slug: subject.slug, name: localized(subject, 'name', locale) } : null,
      next: next ? { id: next.id, title: localized(next, 'title', locale) } : null,
    },
    // To'g'ri javoblar mijozga yuborilmaydi
    questions,
    // Mashq brauzerda bajariladi: mazmuni to'liq yuboriladi, rev natija bilan birga qaytadi
    practice,
    practiceRev: practice ? practiceRevision(practice) : null,
    // Javob bilan birga qaytariladi: savollar shu orada tahrirlangan bo'lsa test qayta yuklanadi
    testRev,
    // Sinov rejimi: dars hali o'quvchilarga ko'rinmaydi, natija va XP yozilmaydi
    trial,
    progress: {
      video: !!progress?.video_done_at,
      slides: !!progress?.slides_done_at,
      sim: !!progress?.sim_done_at,
      practice: !!progress?.practice_done_at,
      practiceBest: (progress?.practice_best as number | null | undefined) ?? null,
      practiceAttempts: (progress?.practice_attempts as number | undefined) ?? 0,
      test: !!progress?.test_passed_at,
      bestScore: (progress?.best_score as number | null) ?? null,
      attempts: (progress?.test_attempts as number | undefined) ?? 0,
      // Muvaffaqiyatsiz urinishdan keyin shu vaqtgacha qayta topshirib bo'lmaydi
      retryAt: retryAt(progress),
    },
  })
})

labs.post('/:id/complete', async (c) => {
  const user = c.get('user')!
  const body = await c.req.json<{ part?: string }>().catch(() => ({}) as { part?: string })
  const found = await loadForAction(c.env.DB, Number(c.req.param('id')), user)
  if (!found) return c.json({ error: 'not_found' }, 404)
  const { lab, trial } = found
  if (await paidLocked(c.env.DB, lab, user)) return c.json({ error: 'payment_required' }, 402)
  if (!trial && (await sequenceLocked(c.env.DB, lab, user))) return c.json({ error: 'lesson_locked' }, 403)
  const labId = lab.id as number
  const part = body.part
  if (!isViewPart(part) || !lab[PART_FIELD[part]]) return c.json({ error: 'invalid_part' }, 400)
  if (trial) return c.json({ gained: 0, xp: await totalXp(c.env.DB, user.id), trial: true })

  // Ko'rish vaqti tekshiruvi: bosqich hali yakunlanmagan bo'lsa, dars ochilganidan beri eng kam vaqt o'tgan bo'lishi kerak.
  // Dars umuman ochilmagan bo'lsa (to'g'ridan-to'g'ri so'rov), hisob shu paytdan boshlanadi.
  const column = PART_COLUMN[part]
  const seen = await c.env.DB.prepare(`SELECT opened_at, ${column} AS done_at FROM lab_progress WHERE user_id = ?1 AND lab_id = ?2`)
    .bind(user.id, labId)
    .first<{ opened_at: string | null; done_at: string | null }>()
  if (!seen?.done_at) {
    if (!seen?.opened_at) await markOpened(c.env.DB, user.id, labId)
    const waitSec = viewWaitSec(part, seen?.opened_at)
    if (waitSec > 0) return c.json({ error: 'too_early', waitSec }, 429)
  }

  await touchProgress(c.env.DB, user.id, labId, column)
  const gained = await award(c.env.DB, user.id, PART_SOURCE[part], labId)
  await autoEnroll(c.env.DB, lab, user)
  return c.json({ gained, xp: await totalXp(c.env.DB, user.id) })
})

/**
 * Mashq natijasi: butun mashq oxirida bitta so'rov. Aniqlik o'tish balidan past bo'lsa ham natija saqlanadi (zaif harflar
 * hisobi uchun), lekin dars bajarilmagan bo'lib qoladi. Qayta urinish cheklanmaydi: takrorlash mashqning maqsadi.
 */
labs.post('/:id/practice', async (c) => {
  const user = c.get('user')!
  const body = await c.req.json<Partial<PracticeResult>>().catch(() => ({}) as Partial<PracticeResult>)
  const found = await loadForAction(c.env.DB, Number(c.req.param('id')), user)
  if (!found) return c.json({ error: 'not_found' }, 404)
  const { lab, trial } = found
  if (await paidLocked(c.env.DB, lab, user)) return c.json({ error: 'payment_required' }, 402)
  if (!trial && (await sequenceLocked(c.env.DB, lab, user))) return c.json({ error: 'lesson_locked' }, 403)
  const labId = lab.id as number
  const practice = readPractice(lab.practice_json)
  if (!practice) return c.json({ error: 'no_practice' }, 400)
  // Mashq shu orada tahrirlangan: natija boshqa mazmunga tegishli
  if (body.rev !== practiceRevision(practice)) return c.json({ error: 'practice_changed' }, 409)
  const score = scorePractice(practice, body)
  if (!score) return c.json({ error: 'practice_result_invalid' }, 400)
  const passed = score.accuracy >= (lab.pass_percent as number)
  const result = { accuracy: score.accuracy, wpm: score.wpm, passed }
  if (trial) return c.json({ ...result, gained: 0, xp: await totalXp(c.env.DB, user.id), trial: true })

  // Dars ochilganidan beri o'tgan vaqt mashqning o'zidan kam bo'lsa natija haqiqiy emas (soat farqi uchun 5 soniya).
  // Dars umuman ochilmagan bo'lsa ham rad etiladi: sahifa uni ochishda o'zi belgilaydi
  const seen = await c.env.DB.prepare(`SELECT opened_at FROM lab_progress WHERE user_id = ?1 AND lab_id = ?2`).bind(user.id, labId).first<{ opened_at: string | null }>()
  const openedAt = Date.parse(seen?.opened_at ?? '')
  if (Number.isNaN(openedAt)) await markOpened(c.env.DB, user.id, labId)
  if (Number.isNaN(openedAt) || Date.now() - openedAt < (Number(body.seconds) - 5) * 1000) return c.json({ error: 'practice_result_invalid' }, 400)

  await c.env.DB.prepare(
    `INSERT INTO lab_progress (user_id, lab_id, practice_best, practice_attempts, practice_done_at)
     VALUES (?1, ?2, ?3, 1, CASE WHEN ?4 = 1 THEN datetime('now') END)
     ON CONFLICT (user_id, lab_id) DO UPDATE SET
       practice_best = MAX(COALESCE(practice_best, 0), ?3),
       practice_attempts = practice_attempts + 1,
       practice_done_at = COALESCE(practice_done_at, CASE WHEN ?4 = 1 THEN datetime('now') END),
       updated_at = datetime('now')`,
  )
    .bind(user.id, labId, score.accuracy, passed ? 1 : 0)
    .run()
  await saveResult(c.env.DB, user.id, labId, practice.alphabet, score, Number(body.seconds))
  const gained = passed ? await award(c.env.DB, user.id, 'lab_practice', labId) : 0
  await autoEnroll(c.env.DB, lab, user)
  return c.json({ ...result, gained, xp: await totalXp(c.env.DB, user.id) })
})

/**
 * Testni boshlash: vaqt shu paytdan serverda hisoblanadi (har savolga QUESTION_SEC). Muddati tugamagan urinish bo'lsa
 * o'sha davom etadi: sahifani yangilash yoki boshqa oynada ochish vaqtni qaytadan boshlamaydi.
 */
labs.post('/:id/test/start', async (c) => {
  const user = c.get('user')!
  const found = await loadForAction(c.env.DB, Number(c.req.param('id')), user)
  if (!found) return c.json({ error: 'not_found' }, 404)
  const { lab, trial } = found
  if (await paidLocked(c.env.DB, lab, user)) return c.json({ error: 'payment_required' }, 402)
  if (!trial && (await sequenceLocked(c.env.DB, lab, user))) return c.json({ error: 'lesson_locked' }, 403)
  const labId = lab.id as number
  const count = (await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM lab_questions WHERE lab_id = ?1`).bind(labId).first<{ n: number }>())?.n ?? 0
  if (count === 0) return c.json({ error: 'no_questions' }, 400)
  const now = Date.now()
  const fresh = { startedAt: new Date(now).toISOString(), leftSec: testLimitSec(count), questionSec: QUESTION_SEC }
  if (trial) return c.json(fresh)

  const progress = await c.env.DB.prepare(`SELECT test_passed_at, test_fail_streak, test_failed_at, test_started_at FROM lab_progress WHERE user_id = ?1 AND lab_id = ?2`)
    .bind(user.id, labId)
    .first<Record<string, unknown>>()
  const wait = retryAt(progress)
  if (wait) return c.json({ error: 'test_cooldown', retryAt: wait }, 429)
  const left = attemptLeftSec(progress?.test_started_at, count, now)
  if (left !== null && left > 0) return c.json({ startedAt: progress!.test_started_at, leftSec: Math.floor(left), questionSec: QUESTION_SEC })
  await c.env.DB.prepare(
    `INSERT INTO lab_progress (user_id, lab_id, test_started_at) VALUES (?1, ?2, ?3)
     ON CONFLICT (user_id, lab_id) DO UPDATE SET test_started_at = ?3, updated_at = datetime('now')`,
  )
    .bind(user.id, labId, fresh.startedAt)
    .run()
  return c.json(fresh)
})

labs.post('/:id/test', async (c) => {
  const user = c.get('user')!
  const body = await c.req.json<{ answers?: unknown; rev?: unknown }>().catch(() => ({}) as { answers?: unknown; rev?: unknown })
  const found = await loadForAction(c.env.DB, Number(c.req.param('id')), user)
  if (!found) return c.json({ error: 'not_found' }, 404)
  const { lab, trial } = found
  if (await paidLocked(c.env.DB, lab, user)) return c.json({ error: 'payment_required' }, 402)
  if (!trial && (await sequenceLocked(c.env.DB, lab, user))) return c.json({ error: 'lesson_locked' }, 403)
  const labId = lab.id as number

  const { results } = await c.env.DB.prepare(
    `SELECT id, correct_index, explanation, options_json FROM lab_questions WHERE lab_id = ?1 ORDER BY sort_order, id`,
  )
    .bind(labId)
    .all<{ id: number; correct_index: number; explanation: string | null; options_json: string }>()
  if (results.length === 0) return c.json({ error: 'no_questions' }, 400)
  // O'quvchi testni ochgandan keyin savollar tahrirlangan: eski javoblar baholanmaydi, urinish ham hisoblanmaydi
  const testRev = testRevision(results)
  if (typeof body.rev === 'string' && body.rev !== testRev) return c.json({ error: 'test_changed', testRev }, 409)

  if (trial) {
    // Sinov: baholanadi va to'g'ri javoblar ko'rsatiladi, lekin hech narsa yozilmaydi (urinish, natija, XP, kutish vaqti)
    const given = answersInOrder(results.map((r) => r.id), body.answers)
    const score = scoreTest(results.map((r) => r.correct_index), given)
    return c.json({
      ...score,
      passed: score.percent >= (lab.pass_percent as number),
      gained: 0,
      review: results.map((r, i) => ({ id: r.id, ok: given[i] === r.correct_index, correct: r.correct_index, explanation: r.explanation })),
      retryAt: null,
      xp: await totalXp(c.env.DB, user.id),
      trial: true,
    })
  }

  // Javobni urinib topishdan himoya: muvaffaqiyatsiz urinishdan keyin kutish kerak
  const before = await c.env.DB.prepare(`SELECT test_passed_at, test_fail_streak, test_failed_at, test_started_at FROM lab_progress WHERE user_id = ?1 AND lab_id = ?2`)
    .bind(user.id, labId)
    .first<Record<string, unknown>>()
  const wait = retryAt(before)
  if (wait) return c.json({ error: 'test_cooldown', retryAt: wait }, 429)
  // Vaqt nazorati: test boshlangan va muddati o'tmagan bo'lishi kerak (rad etilganda urinish hisoblanmaydi)
  const left = attemptLeftSec(before?.test_started_at, results.length)
  if (left === null) return c.json({ error: 'test_not_started' }, 409)
  if (left < -GRACE_SEC) return c.json({ error: 'test_expired' }, 409)

  const given = answersInOrder(results.map((r) => r.id), body.answers)
  const score = scoreTest(results.map((r) => r.correct_index), given)
  const passed = score.percent >= (lab.pass_percent as number)
  const now = new Date().toISOString()

  await c.env.DB.prepare(
    `INSERT INTO lab_progress (user_id, lab_id, best_score, test_attempts, test_passed_at, test_fail_streak, test_failed_at)
     VALUES (?1, ?2, ?3, 1, CASE WHEN ?4 = 1 THEN datetime('now') END, CASE WHEN ?4 = 1 THEN 0 ELSE 1 END, CASE WHEN ?4 = 1 THEN NULL ELSE ?5 END)
     ON CONFLICT (user_id, lab_id) DO UPDATE SET
       best_score = MAX(COALESCE(best_score, 0), ?3),
       test_attempts = test_attempts + 1,
       test_passed_at = COALESCE(test_passed_at, CASE WHEN ?4 = 1 THEN datetime('now') END),
       test_fail_streak = CASE WHEN ?4 = 1 THEN 0 ELSE test_fail_streak + 1 END,
       test_failed_at = CASE WHEN ?4 = 1 THEN test_failed_at ELSE ?5 END,
       test_started_at = NULL,
       updated_at = datetime('now')`,
  )
    .bind(user.id, labId, score.percent, passed ? 1 : 0, now)
    .run()

  // Xato javoblar takrorlash navbatiga tushadi (ertaga, 1-quti). Ular faqat test topshirilgach ko'rsatiladi.
  const tomorrow = addDays(tashkentDay(), 1)
  const wrong = results.filter((r, i) => given[i] !== r.correct_index)
  if (wrong.length) {
    await c.env.DB.batch(
      wrong.map((r) =>
        c.env.DB.prepare(
          `INSERT INTO review_items (user_id, question_id, lab_id, box, due_day, lapses) VALUES (?1, ?2, ?3, 1, ?4, 1)
           ON CONFLICT (user_id, question_id) DO UPDATE SET box = 1, due_day = MIN(due_day, ?4), lapses = lapses + 1, updated_at = datetime('now')`,
        ).bind(user.id, r.id, labId, tomorrow),
      ),
    )
  }

  const gained = passed ? await award(c.env.DB, user.id, 'lab_test', labId) : 0
  await autoEnroll(c.env.DB, lab, user)
  const after = passed
    ? null
    : await c.env.DB.prepare(`SELECT test_passed_at, test_fail_streak, test_failed_at FROM lab_progress WHERE user_id = ?1 AND lab_id = ?2`)
        .bind(user.id, labId)
        .first<Record<string, unknown>>()
  return c.json({
    ...score,
    passed,
    gained,
    reviewQueued: wrong.length,
    // To'g'ri javoblar va qaysi savol xato ekani faqat test topshirilgach ko'rsatiladi.
    // Yiqilganda faqat umumiy natija qaytadi: aks holda javobni savolma-savol urinib topish mumkin edi.
    review: passed ? results.map((r, i) => ({ id: r.id, ok: given[i] === r.correct_index, correct: r.correct_index, explanation: r.explanation })) : null,
    retryAt: retryAt(after),
    xp: await totalXp(c.env.DB, user.id),
  })
})
