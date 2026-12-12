export interface Cue {
  s: number
  e: number
  t: string
}

/** Joriy vaqtga mos qator indeksi (ikkilik qidiruv); hali boshlanmagan bo'lsa -1 */
export function activeCueIndex(cues: Cue[], time: number): number {
  let lo = 0
  let hi = cues.length - 1
  let ans = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (cues[mid].s <= time) {
      ans = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  return ans
}

export function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}
