import type { Locale } from '../../../shared/types'

export function pickLocale(value: string | undefined | null): Locale {
  return value === 'ru' ? 'ru' : 'uz'
}

/** Rus tarjimasi bo'lmasa o'zbekchaga qaytadi */
export function localized(row: Record<string, unknown>, field: string, locale: Locale): string | null {
  const primary = row[`${field}_${locale}`]
  if (typeof primary === 'string' && primary.length > 0) return primary
  const fallback = row[`${field}_uz`]
  return typeof fallback === 'string' && fallback.length > 0 ? fallback : null
}
