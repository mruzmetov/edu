import { describe, expect, it } from 'vitest'
import { isoToLocalInput, localInputToIso, monthGrid, tashkentDayKey, weekDays } from './dates'

describe('dates', () => {
  it('Toshkent kuni', () => {
    expect(tashkentDayKey('2026-12-12T19:30:00Z')).toBe('2026-12-13')
  })
  it('oy to\'ri dushanbadan boshlanadi', () => {
    const g = monthGrid(2026, 11) // dekabr 2026: 1-dekabr seshanba
    expect(g[0]).toBe('2026-11-30')
    expect(g).toHaveLength(42)
    expect(g).toContain('2026-12-31')
  })
  it('hafta', () => {
    expect(weekDays('2026-12-13')).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])
  })
  it('datetime-local', () => {
    expect(localInputToIso('2026-12-15T14:00')).toBe('2026-12-15T09:00:00.000Z')
    expect(isoToLocalInput('2026-12-15T09:00:00.000Z')).toBe('2026-12-15T14:00')
  })
})
