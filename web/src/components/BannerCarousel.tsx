import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Banner } from '../../../shared/types'
import { BANNER_INTERVAL_MS, nextIndex } from '../lib/rotation'
import { ArrowIcon } from './ArrowIcon'

interface Props {
  banners: Banner[]
  intervalMs?: number
  className?: string
}

/**
 * Har 4 soniyada almashadigan reklama bannerlari.
 * Sichqoncha ustida yoki fokusda to'xtaydi; to'xtatish tugmasi bor (WCAG 2.2.2).
 * prefers-reduced-motion yoqilgan bo'lsa avtomatik o'tish o'chadi.
 */
export function BannerCarousel({ banners, intervalMs = BANNER_INTERVAL_MS, className = '' }: Props) {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [paused, setPaused] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )
  const timer = useRef<number | undefined>(undefined)
  const count = banners.length

  const go = useCallback((i: number) => setIndex(nextIndex(i, count, 0)), [count])

  useEffect(() => {
    if (index >= count) setIndex(0)
  }, [count, index])

  useEffect(() => {
    if (count < 2 || hovered || paused) return
    timer.current = window.setTimeout(() => setIndex((i) => nextIndex(i, count)), intervalMs)
    return () => window.clearTimeout(timer.current)
  }, [index, count, hovered, paused, intervalMs])

  if (count === 0) return null

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t('banner.region')}
      className={`relative grid overflow-hidden rounded-3xl border border-ink-100/10 bg-gradient-to-br from-lavender-300/60 via-ink-900 to-rose-300/40 ${className}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-rose-300/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 size-72 rounded-full bg-sand-300/40 blur-3xl" />

      <div className="relative grid h-full" aria-live={paused || hovered ? 'polite' : 'off'}>
        {banners.map((b, i) => {
          const active = i === index
          const photo = !!b.imageUrl
          return (
            <article
              key={b.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} / ${count}`}
              aria-hidden={!active}
              className={`relative col-start-1 row-start-1 flex flex-col gap-4 ${photo ? 'justify-end' : 'justify-center'} p-7 pt-16 transition-all duration-700 motion-reduce:transition-none sm:p-9 sm:pt-16 ${
                active ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'
              }`}
            >
              {photo && (
                <>
                  <img
                    src={b.imageUrl!}
                    alt=""
                    width={1400}
                    height={900}
                    loading={i === 0 ? 'eager' : 'lazy'}
                    className="absolute inset-0 size-full object-cover object-[75%_center]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1d1a33]/95 via-[#1d1a33]/60 to-[#1d1a33]/10" />
                </>
              )}
              {b.badge && (
                <span
                  className={`relative w-fit rounded-full px-3 py-1 text-xs font-bold tracking-wide uppercase ${
                    photo ? 'bg-white/90 text-brand-600' : 'bg-brand-500/15 text-brand-600'
                  }`}
                >
                  {b.badge}
                </span>
              )}
              <h2 className={`relative text-2xl leading-tight font-extrabold sm:text-3xl ${photo ? 'text-white' : 'text-ink-100'}`}>{b.title}</h2>
              {b.subtitle && <p className={`relative max-w-md text-sm ${photo ? 'text-white/85' : 'text-ink-300'}`}>{b.subtitle}</p>}
              {b.cta && b.linkUrl && (
                <Link
                  to={b.linkUrl}
                  tabIndex={active ? 0 : -1}
                  className="relative flex w-fit items-center gap-2 rounded-full bg-brand-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-brand-600"
                >
                  {b.cta}
                  <ArrowIcon />
                </Link>
              )}
            </article>
          )
        })}
      </div>

      {count > 1 && (
        <div className="absolute top-5 right-5 left-7 z-10 flex items-center gap-3 sm:left-9">
          <div className="flex flex-1 gap-1.5">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => go(i)}
                aria-label={t('banner.goTo', { n: i + 1 })}
                aria-current={i === index}
                className="h-1 flex-1 overflow-hidden rounded-full bg-white/40 shadow-sm"
              >
                <span
                  key={`${index}-${paused}-${hovered}`}
                  className="block h-full rounded-full bg-brand-400"
                  style={{
                    width: i < index ? '100%' : i === index ? undefined : '0%',
                    animation:
                      i === index && !paused && !hovered ? `banner-progress ${intervalMs}ms linear forwards` : undefined,
                  }}
                />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="grid size-7 place-items-center rounded-full bg-white/80 text-ink-100 hover:bg-white"
            aria-label={paused ? t('banner.play') : t('banner.pause')}
          >
            {paused ? (
              <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true"><path d="M3 2l7 4-7 4z" fill="currentColor" /></svg>
            ) : (
              <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true"><path d="M3 2h2v8H3zM7 2h2v8H7z" fill="currentColor" /></svg>
            )}
          </button>
        </div>
      )}
    </section>
  )
}
