import { describe, expect, it } from 'vitest'
import { buildIcs } from './ics'

describe('buildIcs', () => {
  it('RFC 5545 tuzilmasi', () => {
    const ics = buildIcs('Test', [{ uid: 'e1@trymerge', title: 'Jonli dars; Python, 1', start: '2026-12-15T09:00:00Z' }], '2026-12-12T00:00:00Z')
    expect(ics).toContain('BEGIN:VCALENDAR\r\n')
    expect(ics).toContain('DTSTART:20261215T090000Z')
    expect(ics).toContain('DTEND:20261215T100000Z')
    expect(ics).toContain('SUMMARY:Jonli dars\; Python\\, 1')
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })
  it('butun kunlik tadbir Toshkent sanasida', () => {
    const ics = buildIcs('T', [{ uid: 'x', title: 'Muddat', start: '2026-12-15T20:00:00Z', allDay: true }])
    expect(ics).toContain('DTSTART;VALUE=DATE:20261216')
  })
  it('uzun qatorlarni bo\'ladi', () => {
    const ics = buildIcs('T', [{ uid: 'x', title: 'a'.repeat(200), start: '2026-12-15T09:00:00Z' }])
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })
})
