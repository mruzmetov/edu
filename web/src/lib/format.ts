export function formatPrice(price: number): string {
  return `${String(Math.max(0, Math.trunc(price))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm`
}

export function formatDate(iso: string, lang: string): string {
  const d = new Date(iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`)
  return d.toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'uz-UZ', { day: 'numeric', month: 'long', year: 'numeric' })
}
