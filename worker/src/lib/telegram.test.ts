import { describe, expect, it } from 'vitest'
import { botLocale, isIdCommand, parseCommand, parseStartParam } from './telegram'

describe('parseStartParam', () => {
  it('deep link parametrini ajratadi', () => {
    expect(parseStartParam('/start abcdEFGH1234_-xyzabcdEFGH1234_-')).toBe('abcdEFGH1234_-xyzabcdEFGH1234_-')
    expect(parseStartParam('/start@zinnuraxon_edubot abcdefghijklmnop')).toBe('abcdefghijklmnop')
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
  it("/admin buyrug'i endi tanilmaydi (maxfiy so'z bilan admin bo'lib bo'lmaydi)", () => {
    expect(parseCommand('/admin s3cret-word')).toBeNull()
    expect(parseCommand('/admin')).toBeNull()
  })
  it('/id buyrug\'ini taniydi', () => {
    expect(isIdCommand('/id')).toBe(true)
    expect(isIdCommand('/myid@trytomergebot')).toBe(true)
    expect(isIdCommand('/id 5')).toBe(false)
  })
  it('/stop, /resume, /help', () => {
    expect(parseCommand('/stop')).toBe('stop')
    expect(parseCommand('/resume@zinnuraxon_edubot')).toBe('resume')
    expect(parseCommand(' /help ')).toBe('help')
    expect(parseCommand('/stop now')).toBeNull()
    expect(parseCommand('stop')).toBeNull()
  })
  it('til: faqat ru alohida, qolgani uz', () => {
    expect(botLocale('ru')).toBe('ru')
    expect(botLocale('uz')).toBe('uz')
    expect(botLocale('en')).toBe('uz')
    expect(botLocale(undefined)).toBe('uz')
  })
})
