export interface Cue {
  s: number
  e: number
  t: string
}

function toSeconds(ts: string): number {
  // 00:01:02.345 | 01:02.345 | 00:01:02,345
  const parts = ts.trim().replace(',', '.').split(':').map(Number)
  if (parts.some((n) => Number.isNaN(n))) return NaN
  return parts.reduce((acc, n) => acc * 60 + n, 0)
}

/** WebVTT yoki SRT matnini transkripsiya qatorlariga aylantiradi */
export function parseTranscript(input: string): Cue[] {
  const text = input.replace(/\r\n?/g, '\n').replace(/^﻿/, '')
  const blocks = text.split(/\n{2,}/)
  const cues: Cue[] = []
  for (const block of blocks) {
    const lines = block.split('\n').filter((l) => l.trim() !== '')
    const idx = lines.findIndex((l) => l.includes('-->'))
    if (idx === -1) continue
    const [a, b] = lines[idx].split('-->')
    const s = toSeconds(a)
    const e = toSeconds(b.trim().split(/\s+/)[0])
    const t = lines
      .slice(idx + 1)
      .join(' ')
      .replace(/<[^>]+>/g, '')
      .trim()
    if (!Number.isFinite(s) || !Number.isFinite(e) || !t) continue
    cues.push({ s: Math.round(s * 100) / 100, e: Math.round(e * 100) / 100, t })
  }
  return cues.sort((x, y) => x.s - y.s)
}

/** YouTube havolasidan yoki to'g'ridan-to'g'ri ID dan 11 belgili video ID ni oladi */
export function youtubeId(input: string): string | null {
  const s = input.trim()
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s
  const m = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/.exec(s)
  return m ? m[1] : null
}
