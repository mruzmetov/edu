import { describe, expect, it } from 'vitest'
import { isIdCommand, parseAdminClaim, parseStartParam } from './telegram'

describe('parseStartParam', () => {
  it('deep link parametrini ajratadi', () => {
    expect(parseStartParam('/start abcdEFGH1234_-xyzabcdEFGH1234_-')).toBe('abcdEFGH1234_-xyzabcdEFGH1234_-')
    expect(parseStartParam('/start@ixtidor_bot abcdefghijklmnop')).toBe('abcdefghijklmnop')
  })
  it("noto'g'ri matnlarni rad etadi", () => {
    expect(parseStartParam('/start')).toBeNull()
    expect(parseStartParam('/start short')).toBeNull()
    expect(parseStartParam('salom')).toBeNull()
    expect(parseStartParam('/start abc def ghi jkl mno')).toBeNull()
    expect(parseStartParam(undefined)).toBeNull()
  })
})

describe('bot buyruqlari', () => {
  it('/admin maxfiy so\'zni ajratadi', () => {
    expect(parseAdminClaim('/admin s3cret-word')).toBe('s3cret-word')
    expect(parseAdminClaim('/admin short')).toBeNull()
    expect(parseAdminClaim('/admin')).toBeNull()
  })
  it('/id buyrug\'ini taniydi', () => {
    expect(isIdCommand('/id')).toBe(true)
    expect(isIdCommand('/myid@trytomergebot')).toBe(true)
    expect(isIdCommand('/id 5')).toBe(false)
  })
})
