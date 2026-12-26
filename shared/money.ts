/** Narxni "2 400 000 so'm" (ruscha: "2 400 000 сум") ko'rinishida yozadi */
export function formatSum(n: number, locale: string = 'uz'): string {
  const digits = String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return locale.startsWith('ru') ? `${digits} сум` : `${digits} so'm`
}
