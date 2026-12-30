export type PartKey = 'video' | 'slides' | 'practice' | 'test' | 'sim'

/**
 * Dars bo'limlari ketma-ket ochiladi: oldingi material (video, taqdimot, mashq) tugamaguncha keyingi bo'lim yopiq.
 * To'sib turgan bo'limning o'rnini qaytaradi, bo'lim ochiq bo'lsa -1. O'zi bajarilgan bo'lim doim ochiq; test o'zidan
 * keyingi simulyatsiyani to'smaydi (u ham o'quv materiali).
 */
export function blockingPart(parts: readonly { key: string; done: boolean }[], index: number): number {
  if (parts[index]?.done) return -1
  return parts.findIndex((p, i) => i < index && p.key !== 'test' && !p.done)
}
