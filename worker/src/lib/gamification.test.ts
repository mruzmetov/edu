import { describe, expect, it } from 'vitest'
import { achievements, currentStreak, longestStreak, tashkentDay } from './gamification'

describe('streak', () => {
  it('bugun yoki kechadan boshlab sanaydi', () => {
    expect(currentStreak(['2026-12-10', '2026-12-11', '2026-12-12'], '2026-12-12')).toBe(3)
    expect(currentStreak(['2026-12-10', '2026-12-11'], '2026-12-12')).toBe(2)
    expect(currentStreak(['2026-12-09'], '2026-12-12')).toBe(0)
    expect(currentStreak([], '2026-12-12')).toBe(0)
  })
  it('oy chegarasidan o\'tadi', () => {
    expect(currentStreak(['2026-11-30', '2026-12-01'], '2026-12-01')).toBe(2)
  })
  it('eng uzun seriya', () => {
    expect(longestStreak(['2026-12-01', '2026-12-02', '2026-12-05', '2026-12-06', '2026-12-07'])).toBe(3)
    expect(longestStreak([])).toBe(0)
  })
  it('Toshkent sanasi', () => {
    expect(tashkentDay(new Date('2026-12-12T20:00:00Z'))).toBe('2026-12-13')
    expect(tashkentDay(new Date('2026-12-12T18:59:00Z'))).toBe('2026-12-12')
  })
  it('yutuqlar', () => {
    const a = achievements({ xp: 600, labsPassed: 1, perfectTests: 0, longestStreak: 3, videos: 0, certificates: 1, reviewDays: 0 })
    expect(a.filter((x) => x.earned).map((x) => x.id)).toEqual(['first_step', 'first_lab', 'streak_3', 'first_cert', 'level_2'])
  })
})
