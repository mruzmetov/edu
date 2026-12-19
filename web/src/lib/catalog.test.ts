import { describe, expect, it } from 'vitest'
import uz from '../i18n/uz.json'
import ru from '../i18n/ru.json'
import { createCatalog, normCategory } from './catalog'

const lookup = (dict: unknown) => (key: string) =>
  String(key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], dict) ?? key)

const catalog = createCatalog(lookup(uz), lookup(ru))

describe('katalog: bo\'lim → yo\'nalish', () => {
  it('har bir bo\'lim va yo\'nalishning uz va ru nomi bor', () => {
    for (const g of catalog.all) {
      expect(g.value).not.toMatch(/^catalog\./)
      expect(g.label).not.toMatch(/^catalog\./)
      for (const d of g.directions) {
        expect(d.value).not.toMatch(/^catalog\./)
        expect(d.label).not.toMatch(/^catalog\./)
      }
    }
  })

  it('bo\'lim tanlansa, uning barcha yo\'nalishlari va eski nomlari mos keladi', () => {
    const f = catalog.resolve('IT va dasturlash')
    expect(f.group?.id).toBe('it')
    expect(f.direction).toBeUndefined()
    for (const c of ['Web dasturlash', 'Python', 'Kiberxavfsizlik', 'Dasturlash']) expect(f.matches.has(normCategory(c))).toBe(true)
    expect(f.matches.has(normCategory('Matematika'))).toBe(false)
  })

  it('eski havola (/kurslar?yonalish=Dasturlash) IT bo\'limiga tushadi', () => {
    expect(catalog.resolve('dasturlash').group?.id).toBe('it')
  })

  it('yo\'nalish tanlansa, faqat shu yo\'nalish (va uning eski nomi) mos keladi', () => {
    const f = catalog.resolve('Matematika')
    expect(f.group?.id).toBe('sciences')
    expect(f.direction?.id).toBe('math')
    expect([...f.matches]).toEqual([normCategory('Matematika')])
  })

  it('katalogda yo\'q nom o\'zi bo\'yicha filtrlanadi', () => {
    const f = catalog.resolve('Boshqa')
    expect(f.group).toBeUndefined()
    expect(f.matches.has('boshqa')).toBe(true)
  })

  it('Attestatsiya o\'z bo\'limiga, qolganlar /kurslar ga olib boradi', () => {
    expect(catalog.linkOf('Attestatsiya')).toBe('/attestatsiya')
    expect(catalog.linkOf('Web dasturlash')).toBe('/kurslar?yonalish=Web%20dasturlash')
  })

  it('kategoriya nomi joriy tilda ko\'rsatiladi', () => {
    expect(catalog.labelOf('Web dasturlash')).toBe('Веб-разработка')
    expect(catalog.labelOf('Dasturlash')).toBe('IT и программирование')
    expect(catalog.labelOf('Noma\'lum')).toBe('Noma\'lum')
  })
})
