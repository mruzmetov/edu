import { describe, expect, it } from 'vitest'
import { activeCueIndex, formatTime } from './transcript'

const cues = [
  { s: 0, e: 2, t: 'a' },
  { s: 2, e: 5, t: 'b' },
  { s: 7, e: 9, t: 'c' },
]

describe('activeCueIndex', () => {
  it('joriy qatorni topadi', () => {
    expect(activeCueIndex(cues, 0)).toBe(0)
    expect(activeCueIndex(cues, 3.1)).toBe(1)
    expect(activeCueIndex(cues, 6)).toBe(1)
    expect(activeCueIndex(cues, 100)).toBe(2)
    expect(activeCueIndex([], 1)).toBe(-1)
  })
  it('vaqt formati', () => {
    expect(formatTime(65.9)).toBe('1:05')
  })
})
