import { describe, expect, it } from 'vitest'
import { courseParts } from './courseSummary'

const lab = (over = {}) => ({ hasVideo: false, hasSlides: false, questionCount: 0, ...over })

describe('Kursning qisqacha mazmuni', () => {
  it('bo\'limlar dars tartibida, nechta darsda borligi bilan', () => {
    expect(courseParts([lab({ hasSlides: true, questionCount: 20, hasSim: true }), lab({ hasSlides: true, questionCount: 20 })])).toEqual([
      { key: 'slides', count: 2 },
      { key: 'test', count: 2 },
      { key: 'sim', count: 1 },
    ])
  })
  it('darslarda yo\'q narsa va\'da qilinmaydi', () => {
    expect(courseParts([lab({ hasPractice: true })]).map((p) => p.key)).toEqual(['practice'])
    expect(courseParts([])).toEqual([])
  })
})
