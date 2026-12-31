import { describe, expect, it } from 'vitest'
import { blockingPart } from './lessonParts'

const parts = (...done: [string, boolean][]) => done.map(([key, d]) => ({ key, done: d }))

describe('blockingPart: dars bo\'limlari ketma-ketligi', () => {
  it('birinchi bo\'lim doim ochiq, keyingisi oldingisi tugaguncha yopiq', () => {
    const p = parts(['video', false], ['slides', false], ['test', false])
    expect([0, 1, 2].map((i) => blockingPart(p, i))).toEqual([-1, 0, 0])
  })
  it('test barcha materiallar tugagach ochiladi', () => {
    expect(blockingPart(parts(['video', true], ['slides', false], ['test', false]), 2)).toBe(1)
    expect(blockingPart(parts(['video', true], ['slides', true], ['test', false]), 2)).toBe(-1)
  })
  it('bajarilgan bo\'lim oldingisi tugamagan bo\'lsa ham ochiq', () => {
    expect(blockingPart(parts(['video', false], ['test', true]), 1)).toBe(-1)
  })
  it('topshirilmagan test simulyatsiyani to\'smaydi', () => {
    expect(blockingPart(parts(['video', true], ['test', false], ['sim', false]), 2)).toBe(-1)
    expect(blockingPart(parts(['video', false], ['test', false], ['sim', false]), 2)).toBe(0)
  })
  it('bitta bo\'limli dars va noto\'g\'ri o\'rin', () => {
    expect(blockingPart(parts(['test', false]), 0)).toBe(-1)
    expect(blockingPart([], -1)).toBe(-1)
  })
})
