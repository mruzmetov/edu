import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { knownWords, practiceSummary, saveResult } from '../lib/practice'
import { isLanguage } from '../../../shared/languages'
import { buildDrill, parsePractice, practiceRevision, scorePractice, type PracticeResult } from '../../../shared/practice'

/** Zaif harflar mashqi: darslardan tashqari, o'quvchining o'z xatolaridan tuziladi. Ball berilmaydi */
export const practice = new Hono<AppEnv>()
practice.use('*', requireRole())

practice.get('/weak', async (c) => {
  const user = c.get('user')!
  // ?alphabet=en: til tanlanmagan bo'lsa oxirgi mashq qilingani
  const want = c.req.query('alphabet')
  const summary = await practiceSummary(c.env.DB, user.id, isLanguage(want) ? want : undefined)
  const drill = buildDrill(summary.weak.map((w) => w.letter), await knownWords(c.env.DB, user.id, summary.lang), summary.lang)
  return c.json({ ...summary, practice: drill, rev: drill ? practiceRevision(drill) : null })
})

practice.post('/weak', async (c) => {
  const user = c.get('user')!
  const body = await c.req.json<Partial<PracticeResult> & { practice?: unknown }>().catch(() => ({}) as Partial<PracticeResult> & { practice?: unknown })
  // Mashq bir martalik (bazada saqlanmaydi): baholash uchun matni natija bilan birga qaytadi. Natija faqat
  // o'quvchining o'z harf statistikasiga ta'sir qiladi, ball va dars holatiga emas
  const parsed = parsePractice(body.practice)
  if (!parsed.ok || !parsed.data) return c.json({ error: 'practice_invalid' }, 400)
  const score = scorePractice(parsed.data, body)
  if (!score) return c.json({ error: 'practice_result_invalid' }, 400)
  await saveResult(c.env.DB, user.id, null, parsed.data.alphabet, score, Number(body.seconds))
  return c.json({ accuracy: score.accuracy, wpm: score.wpm, passed: true, gained: 0 })
})
