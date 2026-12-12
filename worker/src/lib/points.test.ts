import { describe, expect, it } from 'vitest'
import { levelFor, scoreTest } from './points'

describe('points', () => {
  it('daraja hisoblash', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, into: 0 })
    expect(levelFor(520)).toMatchObject({ level: 2, into: 20 })
  })
  it('test baholash', () => {
    expect(scoreTest([0, 2, 1], [0, 2, 3])).toEqual({ correct: 2, total: 3, percent: 67 })
    expect(scoreTest([0], 'x')).toEqual({ correct: 0, total: 1, percent: 0 })
    expect(scoreTest([], [])).toEqual({ correct: 0, total: 0, percent: 0 })
  })
})
