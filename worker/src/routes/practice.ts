import { Hono } from 'hono'
import type { AppEnv } from '../lib/session'
import { requireRole } from '../lib/session'
import { knownWords, practiceSummary, saveResult } from '../lib/practice'
import { buildDrill, parsePractice, practiceRevision, scorePractice, type PracticeResult } from '../../../shared/practice'

/** Zaif harflar mashqi: darslardan tashqari, o'quvchining o'z xatolaridan tuziladi. Ball berilmaydi */
export const practice = new Hono<AppEnv>()
practice.use('*', requireRole())

practice.get('/weak', async (c) => {
  const user = c.get('user')!
  const [summary, words] = await Promise.all([practiceSummary(c.env.DB, user.id), knownWords(c.env.DB, user.id)])
  const drill = buildDrill(summary.weak.map((w) => w.letter), words)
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
  await saveResult(c.env.DB, user.id, null, score, Number(body.seconds))
  return c.json({ accuracy: score.accuracy, wpm: score.wpm, passed: true, gained: 0 })
})
