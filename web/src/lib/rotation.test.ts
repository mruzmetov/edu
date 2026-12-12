import { describe, expect, it } from 'vitest'
import { BANNER_INTERVAL_MS, nextIndex } from './rotation'

describe('nextIndex', () => {
  it('oldinga va orqaga aylanadi', () => {
    expect(nextIndex(0, 3)).toBe(1)
    expect(nextIndex(2, 3)).toBe(0)
    expect(nextIndex(0, 3, -1)).toBe(2)
  })
  it("bo'sh ro'yxatda 0 qaytaradi", () => {
    expect(nextIndex(5, 0)).toBe(0)
  })
  it('oraliq 3-4 soniya orasida', () => {
    expect(BANNER_INTERVAL_MS).toBeGreaterThanOrEqual(3000)
    expect(BANNER_INTERVAL_MS).toBeLessThanOrEqual(4000)
  })
})
