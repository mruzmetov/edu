import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { loadYouTubeApi, type YTPlayer } from '../../lib/youtube'
import { activeCueIndex, formatTime, type Cue } from '../../lib/transcript'
import { Icon } from '../icons/Icon'

interface Props {
  videoId: string
  cues: Cue[]
  /** Videoning 90% qismi ko'rilganda bir marta chaqiriladi */
  onWatched?: () => void
  /** Video pleyeri ochilmadi (YouTube yopiq tarmoq, o'chirilgan video): keyingi bo'lim shu sababli to'silib qolmaydi */
  onFailed?: () => void
}

const WATCH_THRESHOLD = 0.9

const watchedKey = (videoId: string) => `edu.watched.${videoId}`

/** Ko'rilgan soniyalar brauzerda saqlanadi: sahifa yangilansa yoki boshqa bo'limga o'tilsa video boshidan ko'rilmaydi */
function readWatched(videoId: string): Set<number> {
  try {
    const list = JSON.parse(localStorage.getItem(watchedKey(videoId)) ?? '[]') as unknown
    return new Set(Array.isArray(list) ? list.filter((n): n is number => Number.isInteger(n)) : [])
  } catch {
    return new Set()
  }
}

function saveWatched(videoId: string, seen: Set<number>) {
  try {
    if (seen.size > 0) localStorage.setItem(watchedKey(videoId), JSON.stringify([...seen]))
  } catch {
    // Xotira yopiq yoki to'la bo'lsa hisob faqat shu ochilishda yuritiladi
  }
}

/**
 * YouTube (Unlisted) video va uning ostida jonli belgilanadigan transkripsiya.
 * Joriy qator ajratiladi, o'tganlari ✓ bilan belgilanadi, qatorni bosish videoni shu joyga o'tkazadi.
 */
export function VideoWithTranscript({ videoId, cues, onWatched, onFailed }: Props) {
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
  const onFailedRef = useRef(onFailed)
  onFailedRef.current = onFailed

  useEffect(() => {
    let cancelled = false
    let timer: number | undefined
    let saved = 0
    watched.current = readWatched(videoId)
    reported.current = false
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
                if (watched.current.size >= saved + 5) {
                  saved = watched.current.size
                  saveWatched(videoId, watched.current)
                }
                const dur = p.getDuration()
                if (!reported.current && dur > 0 && watched.current.size >= Math.floor(dur * WATCH_THRESHOLD)) {
                  reported.current = true
                  onWatchedRef.current?.()
                }
              }, 250)
            },
            onError: () => onFailedRef.current?.(),
          },
        })
      })
      .catch(() => {
        if (!cancelled) onFailedRef.current?.()
      })

    return () => {
      cancelled = true
      window.clearInterval(timer)
      saveWatched(videoId, watched.current)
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
      <div ref={host} className="aspect-video overflow-hidden rounded-3xl bg-black shadow-pop [&>div]:size-full [&_iframe]:size-full" />
      <p className="flex items-center gap-2 rounded-2xl bg-sand-300/30 px-4 py-2.5 text-xs font-medium text-sand-700">
        <Icon name="sparkle" className="size-4 shrink-0" />
        {t('lab.watchHint')}
      </p>

      <section className="overflow-hidden rounded-3xl border border-ink-700 bg-ink-900 shadow-card" aria-labelledby="transcript-title">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-700 px-5 py-3.5">
          <h3 id="transcript-title" className="flex items-center gap-2 text-sm font-bold text-ink-100">
            <span className="grid size-7 place-items-center rounded-lg bg-brand-50 text-brand-600">
              <Icon name="list" className="size-4" />
            </span>
            {t('lab.transcript')}
          </h3>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-300">
            <input type="checkbox" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)} className="size-4 accent-brand-500" />
            {t('lab.autoScroll')}
          </label>
        </header>
        {cues.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink-500">{t('lab.noTranscript')}</p>
        ) : (
          <ol ref={list} className="relative max-h-80 space-y-0.5 overflow-y-auto p-2">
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
                    className={`flex w-full gap-3 rounded-xl px-3 py-2 text-left text-sm leading-relaxed transition-colors ${
                      state === 'now'
                        ? 'bg-brand-50 text-ink-100 ring-1 ring-brand-200'
                        : state === 'done'
                          ? 'text-ink-500 hover:bg-ink-800'
                          : 'text-ink-100 hover:bg-ink-800'
                    }`}
                  >
                    <span className={`flex w-11 shrink-0 items-center font-mono text-xs tabular-nums ${state === 'now' ? 'font-bold text-brand-600' : 'text-ink-500'}`}>
                      {state === 'done' ? <Icon name="check" className="size-3.5 text-emerald-700" strokeWidth={2.6} /> : formatTime(c.s)}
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
