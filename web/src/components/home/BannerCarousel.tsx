import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Banner } from '../../../../shared/types'
import { BANNER_INTERVAL_MS, nextIndex } from '../../lib/rotation'
import { ArrowIcon } from '../icons/ArrowIcon'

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
      data-reveal="scale"
      aria-roledescription="carousel"
      aria-label={t('banner.region')}
      className={`relative overflow-hidden rounded-[2rem] border border-ink-100/8 bg-gradient-to-br from-lavender-300/70 via-ink-900 to-rose-300/40 shadow-pop ${className}`}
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
          return (
            <article
              key={b.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} / ${count}`}
              aria-hidden={!active}
              className={`col-start-1 row-start-1 flex flex-col gap-4 p-7 pt-16 motion-reduce:transition-none sm:p-9 sm:pt-16 ${
                // Almashishda eski slayd tez yo'qoladi, yangisi undan keyin chiqadi: matnlar ustma-ust tushmaydi
                active
                  ? 'translate-y-0 opacity-100 transition-[opacity,translate] delay-200 duration-500'
                  : 'pointer-events-none translate-y-2 opacity-0 transition-[opacity,translate] duration-200'
              }`}
            >
              {b.badge && (
                <span className="w-fit rounded-full bg-brand-50 px-3 py-1 text-xs font-bold tracking-wide text-brand-700 uppercase">
                  {b.badge}
                </span>
              )}
              <h2 className="text-2xl leading-tight font-extrabold tracking-tight text-ink-100 sm:text-3xl">{b.title}</h2>
              {b.subtitle && <p className="max-w-md text-sm text-ink-300">{b.subtitle}</p>}
              {b.cta && b.linkUrl && (
                <Link
                  to={b.linkUrl}
                  tabIndex={active ? 0 : -1}
                  className="flex h-10 w-fit items-center gap-2 rounded-full bg-brand-500 px-5 text-sm font-semibold text-white shadow-md shadow-brand-500/25 transition hover:bg-brand-strong"
                >
                  {b.cta}
                  <ArrowIcon />
                </Link>
              )}
              {b.imageUrl && (
                // Rasm matn ostidagi bo'sh joyni egallaydi va yuqoriga qarab kartaga singib ketadi
                <div className="relative -mx-7 -mb-7 mt-auto min-h-40 flex-1 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_65%)] sm:-mx-9 sm:-mb-9 sm:min-h-48">
                  <img
                    src={b.imageUrl}
                    alt=""
                    loading={i === 0 ? 'eager' : 'lazy'}
                    className="absolute inset-0 size-full object-cover"
                  />
                </div>
              )}
            </article>
          )
        })}
      </div>

      {count > 1 && (
        <div className="absolute top-5 right-5 left-7 flex items-center gap-3 sm:left-9">
          <div className="flex flex-1 gap-1.5">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => go(i)}
                aria-label={t('banner.goTo', { n: i + 1 })}
                aria-current={i === index}
                className="h-1 flex-1 overflow-hidden rounded-full bg-ink-100/15"
              >
                <span
                  key={`${index}-${paused}-${hovered}`}
                  className="block h-full rounded-full bg-brand-500"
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
            className="grid size-7 place-items-center rounded-full bg-ink-900/80 text-brand-700 shadow-sm hover:bg-ink-900"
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
