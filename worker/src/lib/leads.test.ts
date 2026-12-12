import { describe, expect, it } from 'vitest'
import { formatPrice, outcomesList, validateLead } from './leads'

describe('validateLead', () => {
  it('accepts a normal lead and trims it', () => {
    expect(validateLead({ name: '  Ali   Valiyev ', phone: '+998 90 123-45-67', message: ' salom ' })).toEqual({
      name: 'Ali Valiyev',
      phone: '+998 90 123-45-67',
      message: 'salom',
    })
  })
  it('rejects bad names and phones', () => {
    expect(validateLead({ name: 'A', phone: '+998901234567' })).toEqual({ error: 'invalid_name' })
    expect(validateLead({ name: 'Ali', phone: 'abc' })).toEqual({ error: 'invalid_phone' })
    expect(validateLead({ name: 'Ali', phone: '12345' })).toEqual({ error: 'invalid_phone' })
  })
  it('stores an empty message as null', () => {
    expect(validateLead({ name: 'Ali', phone: '901234567', message: '   ' })).toMatchObject({ message: null })
  })
})

describe('formatPrice / outcomesList', () => {
  it('groups thousands', () => expect(formatPrice(1250000)).toBe("1 250 000 so'm"))
  it('splits outcomes by line and strips bullets', () => {
    expect(outcomesList('- Python asoslari\n\n• Loyiha yaratish\n')).toEqual(['Python asoslari', 'Loyiha yaratish'])
    expect(outcomesList(null)).toEqual([])
  })
})
