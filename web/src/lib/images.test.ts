import { describe, expect, it } from 'vitest'
import { courseCover, subjectImage } from './images'

describe('courseCover', () => {
  it('admin bergan muqovani ustun qo\'yadi', () => {
    expect(courseCover('Python', '/x.webp')).toBe('/x.webp')
  })
  it('katalog nomlarini rasmga bog\'laydi', () => {
    expect(courseCover('Web dasturlash')).toBe('/img/courses/dasturlash.webp')
    expect(courseCover("Sun'iy intellekt")).toBe('/img/courses/dasturlash.webp')
    expect(courseCover('IELTS / CEFR')).toBe('/img/courses/ingliz-tili.webp')
    expect(courseCover('Kimyo')).toBe('/img/subjects/kimyo.webp')
    expect(courseCover('DTM testlari')).toBe('/img/courses/abituriyentlar.webp')
  })
  it('noma\'lum kategoriya uchun umumiy rasm', () => {
    expect(courseCover('Nimadir')).toBe('/img/courses/boshqa.webp')
    expect(courseCover(null)).toBe('/img/courses/boshqa.webp')
  })
})

describe('subjectImage', () => {
  it('fan slugi bo\'yicha', () => {
    expect(subjectImage('tarix')).toBe('/img/subjects/tarix.webp')
    expect(subjectImage('yoq')).toBe('/img/courses/attestatsiya.webp')
  })
})
