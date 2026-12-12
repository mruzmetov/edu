import { describe, expect, it } from 'vitest'
import { randomCode, randomToken, safeEqual, sha256 } from './crypto'

describe('crypto helpers', () => {
  it('6 xonali raqamli kod yaratadi', () => {
    for (let i = 0; i < 200; i++) expect(randomCode()).toMatch(/^\d{6}$/)
  })
  it('Telegram start parametriga mos token', () => {
    const t = randomToken()
    expect(t).toMatch(/^[A-Za-z0-9_-]{32}$/)
    expect(randomToken()).not.toBe(t)
  })
  it('sha256 hex qaytaradi', async () => {
    expect(await sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
  it('safeEqual', () => {
    expect(safeEqual('abc', 'abc')).toBe(true)
    expect(safeEqual('abc', 'abd')).toBe(false)
    expect(safeEqual('abc', 'ab')).toBe(false)
  })
})
