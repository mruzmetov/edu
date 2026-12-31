import { describe, expect, it } from 'vitest'
import { isBlockedKey } from './examLock'

const key = (k: string, mod: Partial<Record<'ctrlKey' | 'metaKey' | 'altKey', boolean>> = {}) => ({ key: k, ctrlKey: false, metaKey: false, altKey: false, ...mod })

describe('Test paytida ushlanadigan tugmalar', () => {
  it('yangilash, chop etish, qidirish, yangi oyna va orqaga', () => {
    for (const k of [key('F5'), key('F12'), key('r', { ctrlKey: true }), key('p', { metaKey: true }), key('c', { ctrlKey: true }), key('ArrowLeft', { altKey: true })]) expect(isBlockedKey(k), k.key).toBe(true)
  })
  it('javob tanlash va ko\'rish qulayligi tugmalari ishlayveradi', () => {
    for (const k of [key('Tab'), key('ArrowDown'), key(' '), key('Enter'), key('a'), key('+', { ctrlKey: true }), key('0', { ctrlKey: true })]) expect(isBlockedKey(k), k.key).toBe(false)
  })
})
