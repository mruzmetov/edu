/**
 * Sahifa almashganda skroll tepaga qaytadimi?
 * PUSH: ha. POP (orqaga/oldinga): yo'q, brauzer eski joyni tiklaydi.
 * REPLACE: yo'q (masalan yangi dars saqlanganda manzil almashadi, muallif o'sha joyida qoladi), faqat kirishdan keyin ha.
 */
export function shouldJumpToTop(type: 'PUSH' | 'POP' | 'REPLACE', from: string, to: string): boolean {
  if (from === to) return false
  return type === 'PUSH' || (type === 'REPLACE' && from === '/kirish')
}
