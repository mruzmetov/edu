import { describe, expect, it } from 'vitest'
import { CERT_CODE_RE, certificateCode, nextReview, publicName, tashkentDayStartUtc, weekStartDay } from './learning'

describe('learning', () => {
  it('Leitner: xato javob 1-qutiga, ertaga', () => {
    expect(nextReview(4, false, '2026-12-17')).toEqual({ mastered: false, box: 1, dueDay: '2026-12-18' })
  })
  it('Leitner: to`g`ri javob keyingi qutiga', () => {
    expect(nextReview(1, true, '2026-12-17')).toEqual({ mastered: false, box: 2, dueDay: '2026-12-20' })
    expect(nextReview(4, true, '2026-12-17')).toEqual({ mastered: false, box: 5, dueDay: '2027-01-16' })
  })
  it('Leitner: 5-qutidan keyin o`zlashtirilgan', () => {
    expect(nextReview(5, true, '2026-12-17')).toEqual({ mastered: true })
  })
  it('Toshkent kuni boshi UTC da', () => {
    expect(tashkentDayStartUtc('2026-12-17')).toBe('2026-12-16 19:00:00')
  })
  it('hafta dushanbadan boshlanadi (Toshkent vaqti)', () => {
    expect(weekStartDay(new Date('2026-12-17T07:00:00Z'))).toBe('2026-12-14') // payshanba
    expect(weekStartDay(new Date('2026-12-20T20:00:00Z'))).toBe('2026-12-21') // Toshkentda dushanba 01:00
    expect(weekStartDay(new Date('2026-12-14T00:00:00Z'))).toBe('2026-12-14')
  })
  it('ochiq ism', () => {
    expect(publicName('Ali', 'valiyev')).toBe('Ali V.')
    expect(publicName('Ali', null)).toBe('Ali')
  })
  it('sertifikat kodi formati', () => {
    expect(certificateCode(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 31]))).toBe('TMA-2345-678Z')
    expect(CERT_CODE_RE.test(certificateCode())).toBe(true)
    expect(CERT_CODE_RE.test('TMA-0000-0000')).toBe(false)
  })
})

import { isNudgeHour } from '../reminders'
describe('takrorlash eslatmasi vaqti', () => {
  it('Toshkent 19:00 dan keyin', () => {
    expect(isNudgeHour(new Date('2026-12-17T13:59:00Z'))).toBe(false) // 18:59
    expect(isNudgeHour(new Date('2026-12-17T14:05:00Z'))).toBe(true) // 19:05
    expect(isNudgeHour(new Date('2026-12-17T18:30:00Z'))).toBe(true) // 23:30
    expect(isNudgeHour(new Date('2026-12-17T19:05:00Z'))).toBe(false) // ertasi 00:05
  })
})
