import { describe, expect, it } from 'vitest'
import { parseTranscript, youtubeId } from './transcript'

describe('parseTranscript', () => {
  it('WebVTT', () => {
    const vtt = `WEBVTT\n\n1\n00:00:00.000 --> 00:00:04.200 align:start\nSalom, <b>bugun</b>\nPython haqida.\n\n00:00:04.200 --> 00:00:09.000\nO'zgaruvchilar.\n`
    expect(parseTranscript(vtt)).toEqual([
      { s: 0, e: 4.2, t: 'Salom, bugun Python haqida.' },
      { s: 4.2, e: 9, t: "O'zgaruvchilar." },
    ])
  })
  it('SRT', () => {
    const srt = `1\r\n00:01:02,500 --> 00:01:05,000\r\nBirinchi\r\n\r\n2\r\n00:01:05,000 --> 00:01:07,250\r\nIkkinchi\r\n`
    expect(parseTranscript(srt)).toEqual([
      { s: 62.5, e: 65, t: 'Birinchi' },
      { s: 65, e: 67.25, t: 'Ikkinchi' },
    ])
  })
  it("bo'sh yoki buzuq matn", () => {
    expect(parseTranscript('salom')).toEqual([])
  })
})

describe('youtubeId', () => {
  it('turli havola shakllari', () => {
    expect(youtubeId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('https://youtu.be/dQw4w9WgXcQ?t=3')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=x')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('https://example.com')).toBeNull()
  })
})
