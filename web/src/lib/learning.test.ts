import { describe, expect, it } from 'vitest'
import { formatDay, goalRatio, timeLeft } from './learning'

describe('learning (web)', () => {
  it('qolgan vaqt', () => {
    const now = Date.parse('2026-12-17T07:00:00Z')
    expect(timeLeft('2026-12-20T19:00:00Z', now)).toEqual({ d: 3, h: 12 })
    expect(timeLeft('2026-12-01T00:00:00Z', now)).toEqual({ d: 0, h: 0 })
  })
  it('sana formati', () => {
    expect(formatDay('2026-12-20', 'uz')).toBe('20-dekabr')
    expect(formatDay('2026-12-20', 'uz', true)).toBe('20-dekabr, 2026-yil')
    expect(formatDay('2026-12-20', 'ru')).toBe('20 декабря')
  })
  it('kunlik maqsad ulushi', () => {
    expect(goalRatio(25, 50)).toBe(0.5)
    expect(goalRatio(80, 50)).toBe(1)
    expect(goalRatio(0, 0)).toBe(1)
  })
})
