/** Sinf nomlarini birlashtirish (falsy qiymatlar tashlab yuboriladi) */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
