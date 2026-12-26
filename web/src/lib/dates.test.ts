import { describe, expect, it } from 'vitest'
import { isoToLocalInput, localInputToIso, monthGrid, tashkentDayKey, weekDays, longDate, dayTime } from './dates'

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

describe('longDate', () => {
  it("bazadagi UTC vaqtini Toshkent bo'yicha to'liq sana qiladi", () => {
    expect(longDate('2026-12-20 17:12:56', 'uz')).toBe('2026-yil 20-dekabr')
    expect(longDate('2026-12-20 17:12:56', 'ru')).toBe('20 декабря 2026 г.')
  })
  it("UTC bo'yicha kechqurun Toshkentda keyingi kun bo'ladi", () => {
    expect(longDate('2026-12-31 19:30:00', 'uz')).toBe('2027-yil 1-yanvar')
    expect(longDate('2026-03-05T18:59:59Z', 'uz')).toBe('2026-yil 5-mart')
  })
  it("tushunarsiz qiymat o'zgarishsiz qaytadi", () => {
    expect(longDate('nomalum', 'uz')).toBe('nomalum')
  })
})

describe('dayTime', () => {
  it("Toshkent vaqti bilan kun va soatni yozadi", () => {
    expect(dayTime('2026-12-23T10:00:00.000Z', 'uz')).toBe('23-dekabr, 15:00')
    expect(dayTime('2026-12-23T10:05:00.000Z', 'ru')).toBe('23 декабря, 15:05')
  })
  it("UTC bo'yicha kechqurun Toshkentda keyingi kunga o'tadi", () => {
    expect(dayTime('2026-12-31T20:30:00.000Z', 'uz')).toBe('1-yanvar, 01:30')
  })
  it("kun bo'yi tadbirda soat yozilmaydi; tushunarsiz qiymat o'zgarishsiz qaytadi", () => {
    expect(dayTime('2026-12-23T10:00:00.000Z', 'uz', true)).toBe('23-dekabr')
    expect(dayTime('nomalum', 'uz')).toBe('nomalum')
  })
})
