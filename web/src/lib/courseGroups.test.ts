import { describe, expect, it } from 'vitest'
import ru from '../i18n/sections/public.ru.json'
import uz from '../i18n/sections/public.uz.json'
import { COURSE_GROUPS, catalogEntries, groupOf } from './courseGroups'

const list = (...slugs: string[]) => slugs.map((slug) => ({ slug }))

describe('Katalogda til bo\'yicha kurslar', () => {
  it('uchta klaviatura kursi bitta karta bo\'ladi, tillar belgilangan tartibda', () => {
    const r = catalogEntries(list('klaviatura-inglizcha', 'python', 'klaviatura-ozbekcha', 'klaviatura-ruscha', 'yangi-alifbo'))
    expect(r.map((e) => e.key)).toEqual(['group-typing', 'python', 'yangi-alifbo'])
    expect(r[0].group && r[0].options.map((o) => [o.lang, o.course.slug])).toEqual([
      ['uz', 'klaviatura-ozbekcha'],
      ['ru', 'klaviatura-ruscha'],
      ['en', 'klaviatura-inglizcha'],
    ])
  })

  it('ikkitasi bor bo\'lsa shu ikkitasi, bittasi qolsa oddiy karta', () => {
    const two = catalogEntries(list('klaviatura-inglizcha', 'klaviatura-ruscha'))
    expect(two).toHaveLength(1)
    expect(two[0].group && two[0].options.map((o) => o.lang)).toEqual(['ru', 'en'])
    expect(catalogEntries(list('klaviatura-ruscha'))).toEqual([{ key: 'klaviatura-ruscha', course: { slug: 'klaviatura-ruscha' } }])
    expect(catalogEntries([])).toEqual([])
  })

  it('boshqa kurslar guruhga tushmaydi', () => {
    expect(groupOf('yangi-alifbo')).toBeUndefined()
    expect(groupOf(undefined)).toBeUndefined()
  })

  it('har guruh va tilning nomi ikkala tilda bor', () => {
    for (const dict of [uz, ru]) {
      const names = dict.pub.courseGroups as unknown as Record<string, Record<string, string>>
      for (const g of COURSE_GROUPS) {
        expect(names[g.id].title && names[g.id].text).toBeTruthy()
        for (const o of g.options) expect(names.languages[o.lang]).toBeTruthy()
      }
    }
  })
})
