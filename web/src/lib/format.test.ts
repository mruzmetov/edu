import { describe, expect, it } from 'vitest'
import { formatPrice } from './format'
import { fieldHref, sectionHref } from './fields'

describe('formatPrice', () => {
  it('groups thousands', () => {
    expect(formatPrice(450000)).toBe("450 000 so'm")
    expect(formatPrice(0)).toBe("0 so'm")
  })
})

describe('fields', () => {
  it('builds field and section links under /sohalar', () => {
    expect(fieldHref('it')).toBe('/sohalar/it')
    expect(sectionHref('talim', 'matematika')).toBe('/sohalar/talim/matematika')
  })
})
