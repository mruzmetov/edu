import { describe, expect, it } from 'vitest'
import { shouldJumpToTop } from './navigation'

describe('Sahifa almashganda skroll', () => {
  it('yangi sahifa tepadan boshlanadi', () => {
    expect(shouldJumpToTop('PUSH', '/', '/kurslar')).toBe(true)
    expect(shouldJumpToTop('PUSH', '/kurslar', '/kurslar/python-asoslari')).toBe(true)
  })

  it("orqaga qaytilganda va filtr o'zgarganda joyi saqlanadi", () => {
    expect(shouldJumpToTop('POP', '/kurslar/python-asoslari', '/kurslar')).toBe(false)
    expect(shouldJumpToTop('PUSH', '/kurslar', '/kurslar')).toBe(false)
  })

  it("yangi dars saqlanganda muallif joyida qoladi, kirishdan keyin esa sahifa tepadan ochiladi", () => {
    expect(shouldJumpToTop('REPLACE', '/admin/laboratoriyalar/yangi', '/admin/laboratoriyalar/7')).toBe(false)
    expect(shouldJumpToTop('REPLACE', '/kirish', '/panel')).toBe(true)
  })
})
