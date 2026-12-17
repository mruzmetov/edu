/** Ariza (lead) maydonlarini tekshirish. Xato bo'lsa xato kodini, aks holda tozalangan qiymatlarni qaytaradi. */
export interface LeadInput {
  name: string
  phone: string
  message: string | null
}

export function validateLead(b: Record<string, unknown>): LeadInput | { error: string } {
  const name = typeof b.name === 'string' ? b.name.trim().replace(/\s+/g, ' ') : ''
  const phone = typeof b.phone === 'string' ? b.phone.trim() : ''
  const message = typeof b.message === 'string' ? b.message.trim().slice(0, 1000) : ''
  if (name.length < 2 || name.length > 100) return { error: 'invalid_name' }
  const digits = phone.replace(/\D/g, '')
  if (!/^[+0-9 ()-]{7,20}$/.test(phone) || digits.length < 7 || digits.length > 15) return { error: 'invalid_phone' }
  return { name, phone, message: message || null }
}

export function formatPrice(price: number): string {
  return `${String(Math.max(0, Math.trunc(price))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm`
}

export function outcomesList(text: unknown): string[] {
  if (typeof text !== 'string') return []
  return text
    .split('\n')
    .map((s) => s.replace(/^[-•*\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, 20)
}
