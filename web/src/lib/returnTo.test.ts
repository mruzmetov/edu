import { describe, expect, it } from 'vitest'
import { safePath } from './returnTo'

describe('safePath: kirishdan keyin faqat ichki manzilga qaytiladi', () => {
  it('ichki manzillarni qabul qiladi', () => {
    expect(safePath('/lab/12')).toBe('/lab/12')
    expect(safePath('/kurslar/python-asoslari?x=1')).toBe('/kurslar/python-asoslari?x=1')
  })
  it('tashqi va buzilgan manzillarni rad etadi', () => {
    for (const bad of ['https://yomon.example', '//yomon.example', '/\\yomon.example', 'lab/1', '', null, undefined, 5, '/a\nb']) expect(safePath(bad)).toBeNull()
  })
  it("kirish sahifasining o'ziga qaytarmaydi", () => {
    expect(safePath('/kirish')).toBeNull()
    expect(safePath('/kirish?x=1')).toBeNull()
  })
})
