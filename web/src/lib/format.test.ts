import { describe, expect, it } from 'vitest'
import { formatPrice } from './format'
import { DIRECTIONS, directionHref, findDirection } from './directions'

describe('formatPrice', () => {
  it('groups thousands', () => {
    expect(formatPrice(450000)).toBe("450 000 so'm")
    expect(formatPrice(0)).toBe("0 so'm")
  })
})

describe('directions', () => {
  it('links attestatsiya to its own section and others to /talim', () => {
    expect(directionHref(findDirection('attestatsiya')!)).toBe('/attestatsiya')
    expect(directionHref(findDirection('dasturlash')!)).toBe('/talim/dasturlash')
    expect(new Set(DIRECTIONS.map((d) => d.slug)).size).toBe(DIRECTIONS.length)
  })
})
