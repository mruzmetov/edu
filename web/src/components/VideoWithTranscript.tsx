import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { loadYouTubeApi, type YTPlayer } from '../lib/youtube'
import { activeCueIndex, formatTime, type Cue } from '../lib/transcript'
import { LuCheck } from 'react-icons/lu'

interface Props {
  videoId: string
  cues: Cue[]
  /** Videoning 90% qismi ko'rilganda bir marta chaqiriladi */
  onWatched?: () => void
}

const WATCH_THRESHOLD = 0.9

/**
 * YouTube (Unlisted) video va uning ostida jonli belgilanadigan transkripsiya.
 * Joriy qator ajratiladi, o'tganlari ✓ bilan belgilanadi, qatorni bosish videoni shu joyga o'tkazadi.
 */
export function VideoWithTranscript({ videoId, cues, onWatched }: Props) {
  const { t } = useTranslation()
  const host = useRef<HTMLDivElement>(null)
  const player = useRef<YTPlayer | null>(null)
  const list = useRef<HTMLOListElement>(null)
  const watched = useRef<Set<number>>(new Set())
  const reported = useRef(false)
  const [time, setTime] = useState(0)
  const [autoScroll, setAutoScroll] = useState(true)
  const onWatchedRef = useRef(onWatched)
  onWatchedRef.current = onWatched

  useEffect(() => {
    let cancelled = false
    let timer: number | undefined
    const mount = document.createElement('div')
    host.current?.appendChild(mount)

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return
        player.current = new YT.Player(mount, {
          videoId,
          host: 'https://www.youtube-nocookie.com',
          playerVars: { rel: 0, modestbranding: 1, playsinline: 1 },
          events: {
            onReady: () => {
              timer = window.setInterval(() => {
                const p = player.current
                if (!p) return
                const now = p.getCurrentTime()
                setTime(now)
                if (p.getPlayerState() === YT.PlayerState.PLAYING) watched.current.add(Math.floor(now))
                const dur = p.getDuration()
                if (!reported.current && dur > 0 && watched.current.size >= Math.floor(dur * WATCH_THRESHOLD)) {
                  reported.current = true
                  onWatchedRef.current?.()
                }
              }, 250)
            },
          },
        })
      })
      .catch(() => {})

    return () => {
      cancelled = true
      window.clearInterval(timer)
      player.current?.destroy()
      player.current = null
      mount.remove()
    }
  }, [videoId])

  const active = activeCueIndex(cues, time)

  useEffect(() => {
    if (!autoScroll || active < 0 || !list.current) return
    const el = list.current.children[active] as HTMLElement | undefined
    if (!el) return
    const box = list.current
    box.scrollTo({ top: el.offsetTop - box.clientHeight / 3, behavior: 'smooth' })
  }, [active, autoScroll])

  return (
    <div className="space-y-4">
      <div ref={host} className="aspect-video overflow-hidden rounded-2xl bg-black [&>div]:size-full [&_iframe]:size-full" />
      <p className="text-xs text-ink-500">{t('lab.watchHint')}</p>

      <section className="rounded-2xl border border-ink-100/10 bg-ink-900">
        <header className="flex items-center justify-between border-b border-ink-100/5 px-4 py-3">
          <h3 className="text-sm font-bold text-ink-100">{t('lab.transcript')}</h3>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-300">
            <input type="checkbox" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)} className="accent-brand-500" />
            {t('lab.autoScroll')}
          </label>
        </header>
        {cues.length === 0 ? (
          <p className="px-4 py-6 text-sm text-ink-500">{t('lab.noTranscript')}</p>
        ) : (
          <ol ref={list} className="relative max-h-72 space-y-0.5 overflow-y-auto p-2">
            {cues.map((c, i) => {
              const state = i === active ? 'now' : i < active ? 'done' : 'next'
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => {
                      player.current?.seekTo(c.s, true)
                      player.current?.playVideo()
                      setTime(c.s)
                    }}
                    aria-current={state === 'now' ? 'true' : undefined}
                    data-start={c.s}
                    data-end={c.e}
                    className={`flex w-full gap-3 rounded-lg px-3 py-2 text-left text-sm leading-relaxed transition-colors ${
                      state === 'now'
                        ? 'bg-brand-500/20 text-ink-100'
                        : state === 'done'
                          ? 'text-ink-500 hover:bg-ink-100/5'
                          : 'text-ink-100 hover:bg-ink-100/5'
                    }`}
                  >
                    <span className={`w-10 shrink-0 font-mono text-xs ${state === 'now' ? 'text-brand-600' : 'text-ink-500'}`}>
                      {state === 'done' ? <LuCheck className="size-4 text-emerald-600" aria-label="✓" /> : formatTime(c.s)}
                    </span>
                    <span>{c.t}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        )}
      </section>
    </div>
  )
}
