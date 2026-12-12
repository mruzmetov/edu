/** Banner aylanishi uchun standart oraliq (ms). Talab: 3-4 soniya. */
export const BANNER_INTERVAL_MS = 3500

export function nextIndex(current: number, length: number, step = 1): number {
  if (length <= 0) return 0
  return (((current + step) % length) + length) % length
}
