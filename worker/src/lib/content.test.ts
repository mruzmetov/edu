import { beforeEach, describe, expect, it } from 'vitest'
import { createTestD1 } from '../testing/d1'
import { looksOld } from '../../../shared/alphabet'
import { parsePractice, readPractice, type PracticeStep } from '../../../shared/practice'
import content from '../../../content/yangi-alifbo.json'

/** Tayyor kurs mazmuni: har dars tekshiruvdan o'tadi, SQL fayl JSON bilan mos va qayta ishlatilganda takrorlamaydi */
const node = (name: string) => import(/* @vite-ignore */ name as string)
const probe = await createTestD1()

describe('Yangi alifbo kursi mazmuni', () => {
  it.each(content.labs.map((l) => [l.title_uz, l] as const))('%s: mashq yaroqli va yangi yozuvda', (_, lab) => {
    const r = parsePractice({ steps: lab.steps })
    expect(r).toMatchObject({ ok: true })
    // Tekshiruv hech narsani o'zgartirmasin: apostrof va bo'shliqlar allaqachon to'g'ri yozilgan
    expect(r.ok && r.data?.steps).toEqual(lab.steps)
    for (const item of (lab.steps as PracticeStep[]).flatMap((s) => s.items)) expect(looksOld(item), item).toBe(false)
    expect(lab.title_ru && lab.summary_uz && lab.summary_ru).toBeTruthy()
  })

  it('test savollari to\'liq', () => {
    for (const q of content.labs.flatMap((l) => l.questions ?? [])) {
      expect(q.options[q.correct]).toBeTruthy()
      expect(new Set(q.options).size).toBe(q.options.length)
      if ('options_ru' in q && q.options_ru) expect(q.options_ru).toHaveLength(q.options.length)
      expect(q.prompt_ru).toBeTruthy()
    }
  })

  describe.skipIf(!probe)('SQL', () => {
    let sql = ''
    let db: D1Database
    beforeEach(async () => {
      const fs = await node('node:fs')
      sql = fs.readFileSync('content/yangi-alifbo.sql', 'utf8') as string
      db = (await createTestD1())!
    })

    it('JSON dan hosil qilingan faylga mos (npm run content:sql)', async () => {
      const { courseSql } = await node('../../../scripts/course-sql.mjs')
      expect(courseSql(content)).toBe(sql)
    })

    it('qoralama kurs yaratadi, ikkinchi marta ishlatilganda takrorlamaydi va admin tahririga tegmaydi', async () => {
      await db.exec(sql)
      await db.prepare(`UPDATE courses SET title_uz = 'Admin nomi'`).run()
      await db.exec(sql)
      const course = await db.prepare(`SELECT id, title_uz, is_published FROM courses WHERE slug = 'yangi-alifbo'`).first()
      expect(course).toMatchObject({ title_uz: 'Admin nomi', is_published: 0 })
      const { results } = await db.prepare(`SELECT title_uz, practice_json, is_free_preview FROM labs ORDER BY sort_order`).all<{ title_uz: string; practice_json: string; is_free_preview: number }>()
      expect(results.map((l) => l.title_uz)).toEqual(content.labs.map((l) => l.title_uz))
      expect(results.every((l) => readPractice(l.practice_json))).toBe(true)
      expect(results.filter((l) => l.is_free_preview)).toHaveLength(1)
      const qs = await db.prepare(`SELECT options_json, options_ru_json, correct_index FROM lab_questions ORDER BY sort_order`).all<{ options_json: string; options_ru_json: string | null; correct_index: number }>()
      const want = content.labs.flatMap((l) => l.questions ?? [])
      expect(qs.results.map((q) => [JSON.parse(q.options_json), q.correct_index])).toEqual(want.map((q) => [q.options, q.correct]))
    })
  })
})
