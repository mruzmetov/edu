import { describe, expect, it } from 'vitest'
import { CODE_PATTERN, cleanFullName, newCertificateCode, normalizeCode } from './certificates'

describe('sertifikat kodi', () => {
  it("yangi kod ZE-XXXXX-XXXXX ko'rinishida va takrorlanmaydi", () => {
    const codes = new Set(Array.from({ length: 200 }, newCertificateCode))
    expect(codes.size).toBe(200)
    for (const c of codes) expect(c).toMatch(CODE_PATTERN)
  })

  it("o'xshash belgilar (I, O, 0, 1) ishlatilmaydi", () => {
    const all = Array.from({ length: 300 }, newCertificateCode).join('').replace(/ZE-|-/g, '')
    expect(all).not.toMatch(/[IO01]/)
  })

  it("kichik harf va bo'shliqli kod to'g'rilanadi, noto'g'risi rad etiladi", () => {
    expect(normalizeCode('  ze-abcde-23456 ')).toBe('ZE-ABCDE-23456')
    expect(normalizeCode('ZE-ABCDE-2345')).toBeNull()
    expect(normalizeCode('ZE-ABCDE-2345O')).toBeNull()
    expect(normalizeCode("ZE-ABCDE-23456' OR 1=1")).toBeNull()
    expect(normalizeCode(undefined)).toBeNull()
  })
})

describe('sertifikatdagi ism', () => {
  it("ortiqcha bo'shliqlar olinadi, apostrof bir xil ko'rinishga keladi", () => {
    expect(cleanFullName("  Ro\u2018zmetov   Mohirbek ")).toBe("Ro'zmetov Mohirbek")
    expect(cleanFullName('Анна-Мария Иванова')).toBe('Анна-Мария Иванова')
  })

  it("juda qisqa, juda uzun, raqamli, emoji yoki belgili ism rad etiladi", () => {
    expect(cleanFullName('A')).toBeNull()
    expect(cleanFullName('x'.repeat(81))).toBeNull()
    expect(cleanFullName('Ali 123')).toBeNull()
    expect(cleanFullName('🔥 Ali 🔥')).toBeNull()
    expect(cleanFullName('<b>Ali</b>')).toBeNull()
    expect(cleanFullName('. -')).toBeNull()
    expect(cleanFullName(42)).toBeNull()
  })
})
