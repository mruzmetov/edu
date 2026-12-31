import { beforeEach, describe, expect, it } from 'vitest'
import { createTestD1 } from '../testing/d1'
import { NEW_LETTERS, looksOld } from '../../../shared/alphabet'
import type { LanguageId } from '../../../shared/languages'
import { parsePractice, readPractice, type PracticeStep } from '../../../shared/practice'

/** content/ papkasidagi hamma tayyor kurs: har dars tekshiruvdan o'tadi, SQL fayl JSON bilan mos va qayta ishlatilganda takrorlamaydi */
interface ContentLab {
  title_uz: string
  title_ru: string
  summary_uz: string
  summary_ru: string
  /** Shu darsda birinchi marta o'tiladigan belgilar (klaviatura kurslarida) */
  letters?: string
  steps: PracticeStep[]
  questions?: { prompt_uz: string; prompt_ru: string; options: string[]; options_ru?: string[]; correct: number }[]
}
interface Content {
  slug: string
  alphabet?: LanguageId
  title_uz: string
  title_ru: string
  description_uz: string
  description_ru: string
  category: string
  labs: ContentLab[]
}

const node = (name: string) => import(/* @vite-ignore */ name as string)
const fs = await node('node:fs')
const courses: Content[] = (fs.readdirSync('content') as string[]).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(`content/${f}`, 'utf8')))
const probe = await createTestD1()

it('asosiy kurs va uch tildagi klaviatura kursi bor', () => {
  expect(courses.map((c) => [c.slug, c.alphabet ?? 'uz-new', c.labs.length])).toEqual([
    ['klaviatura-inglizcha', 'en', 24],
    ['klaviatura-ozbekcha', 'uz-new', 24],
    ['klaviatura-ruscha', 'ru', 24],
    ['yangi-alifbo', 'uz-new', 10],
  ])
})

describe.each(courses.map((c) => [c.slug, c] as const))('Kurs mazmuni: %s', (slug, content) => {
  it.each(content.labs.map((l) => [l.title_uz, l] as const))('%s: mashq yaroqli, izohi ikki tilda', (_, lab) => {
    const r = parsePractice({ alphabet: content.alphabet, steps: lab.steps })
    expect(r).toMatchObject({ ok: true })
    // Tekshiruv hech narsani o'zgartirmasin: apostrof va bo'shliqlar allaqachon to'g'ri yozilgan
    expect(r.ok && r.data?.steps).toEqual(lab.steps)
    if ((content.alphabet ?? 'uz-new') === 'uz-new') for (const item of lab.steps.flatMap((s) => s.items)) expect(looksOld(item), item).toBe(false)
    expect(lab.title_ru && lab.summary_uz && lab.summary_ru).toBeTruthy()
  })

  it('kurs va dars nomlari to\'liq, darslar nomi takrorlanmaydi (SQL darsni nomidan taniydi)', () => {
    expect(content.title_uz && content.title_ru && content.description_uz && content.description_ru && content.category).toBeTruthy()
    expect(new Set(content.labs.map((l) => l.title_uz)).size).toBe(content.labs.length)
    expect(new Set(content.labs.map((l) => l.title_ru)).size).toBe(content.labs.length)
  })

  it.runIf(content.labs.some((l) => l.letters !== undefined))('faqat o\'tilgan harf va belgilar so\'raladi, bosh harf faqat Shift bosqichlarida', () => {
    const known = new Set(' ')
    for (const lab of content.labs) {
      for (const c of lab.letters!) {
        expect(known.has(c), `${lab.title_uz}: ${c} oldin o'tilgan`).toBe(false)
        known.add(c)
      }
      const typed = lab.steps.flatMap((s) => s.items.map((item) => ({ item, caps: s.caps })))
      for (const { item, caps } of typed) {
        expect([...item.toLowerCase()].filter((c) => !known.has(c)), `${lab.title_uz}: ${item}`).toEqual([])
        if (!caps) expect(item, lab.title_uz).toBe(item.toLowerCase())
      }
      // Har yangi harf shu darsning o'zida yetarlicha takrorlanadi
      const text = typed.map((x) => x.item.toLowerCase()).join('')
      for (const c of lab.letters!) expect(text.split(c).length - 1, `${lab.title_uz}: ${c}`).toBeGreaterThanOrEqual(/\p{L}/u.test(c) ? 10 : 3)
    }
    // Yangi o'zbek harflarining rasmiy tugmasi tasdiqlanmagan: klaviatura kursi ularni o'rgatmaydi
    for (const c of NEW_LETTERS) expect(known.has(c)).toBe(false)
  })

  it('test savollari to\'liq', () => {
    for (const q of content.labs.flatMap((l) => l.questions ?? [])) {
      expect(q.options[q.correct]).toBeTruthy()
      expect(new Set(q.options).size).toBe(q.options.length)
      if (q.options_ru) {
        expect(q.options_ru).toHaveLength(q.options.length)
        expect(new Set(q.options_ru).size).toBe(q.options.length)
      }
      expect(q.prompt_uz && q.prompt_ru).toBeTruthy()
    }
    expect(content.labs.at(-1)!.questions?.length).toBeGreaterThanOrEqual(5)
  })

  describe.skipIf(!probe)('SQL', () => {
    const sql = fs.readFileSync(`content/${slug}.sql`, 'utf8') as string
    let db: D1Database
    beforeEach(async () => {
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
      const course = await db.prepare(`SELECT title_uz, is_published, price FROM courses WHERE slug = ?`).bind(slug).first()
      expect(course).toEqual({ title_uz: 'Admin nomi', is_published: 0, price: null })
      const { results } = await db.prepare(`SELECT title_uz, practice_json, is_free_preview FROM labs ORDER BY sort_order`).all<{ title_uz: string; practice_json: string; is_free_preview: number }>()
      expect(results.map((l) => l.title_uz)).toEqual(content.labs.map((l) => l.title_uz))
      expect(results.map((l) => readPractice(l.practice_json))).toEqual(content.labs.map((l) => ({ v: 1, alphabet: content.alphabet ?? 'uz-new', steps: l.steps })))
      expect(results.map((l) => l.is_free_preview)).toEqual(content.labs.map((_, i) => (i === 0 ? 1 : 0)))
      const qs = await db.prepare(`SELECT options_json, options_ru_json, correct_index FROM lab_questions ORDER BY sort_order`).all<{ options_json: string; options_ru_json: string | null; correct_index: number }>()
      const want = content.labs.flatMap((l) => l.questions ?? [])
      expect(qs.results.map((q) => [JSON.parse(q.options_json), q.options_ru_json && JSON.parse(q.options_ru_json), q.correct_index])).toEqual(want.map((q) => [q.options, q.options_ru ?? null, q.correct]))
    })
  })
})

describe.skipIf(!probe)('Hamma kurs birga', () => {
  it('bir bazaga ketma-ket qo\'shiladi, darslar aralashmaydi', async () => {
    const db = (await createTestD1())!
    for (const c of courses) await db.exec(fs.readFileSync(`content/${c.slug}.sql`, 'utf8') as string)
    const { results } = await db.prepare(`SELECT c.slug, COUNT(*) AS n FROM labs l JOIN courses c ON c.id = l.course_id GROUP BY c.slug ORDER BY c.slug`).all<{ slug: string; n: number }>()
    expect(results).toEqual(courses.map((c) => ({ slug: c.slug, n: c.labs.length })))
  })
})
