import { describe, expect, it } from 'vitest'
import { checkForm, convertText, fromForm, hasOldSpelling, newStep, toForm } from './practiceForm'

describe('Mashq muharriri', () => {
  it('saqlangan mashq formaga va qaytib bir xil o\'tadi', () => {
    const p = { v: 1 as const, alphabet: 'uz-new' as const, steps: [{ kind: 'gap' as const, items: ['quş', 'şahar'] }] }
    expect(fromForm(toForm(p))).toEqual({ alphabet: 'uz-new', steps: p.steps })
    expect(fromForm(toForm(null))).toBeNull()
  })

  it('xato qatori matn maydonidagi o\'rni bilan ko\'rsatiladi', () => {
    expect(checkForm([newStep('gap', 'quş\n\nkitob')])).toEqual({ reason: 'no_new_letter', step: 0, line: 2 })
    expect(checkForm([newStep('gap', 'quş'), newStep('spot', 'Şahar')])).toEqual({ reason: 'sentence', step: 1, line: 0 })
    expect(checkForm([newStep('meet', 'ş şahar')])).toEqual({ reason: 'no_task', step: undefined })
    expect(checkForm([newStep('text', 'Quş uçdi.')])).toBeNull()
    expect(checkForm([])).toBeNull()
  })

  it('eski yozuv qatorma-qator o\'giriladi', () => {
    expect(hasOldSpelling("quş\ncho'l")).toBe(true)
    expect(convertText("cho'l\n\nshahar")).toBe('çöl\n\nşahar')
    expect(hasOldSpelling('çöl\nşahar')).toBe(false)
  })
})
