import { describe, expect, it } from 'vitest'
import { parseStartParam } from './telegram'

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
