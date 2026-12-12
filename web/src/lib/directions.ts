import type { IconType } from 'react-icons'
import { DIRECTION_ICONS } from './icons'

/** Ta'lim yo'nalishlari. Kurs "category" maydoni shu slug'lardan biri bo'ladi. */
export interface Direction {
  slug: string
  icon: IconType
  /** Kartochka foni uchun Tailwind sinfi (palitra ranglari) */
  tone: string
  /** Alohida sahifaga olib boradi (masalan Attestatsiya) */
  href?: string
}

export const DIRECTIONS: Direction[] = [
  { slug: 'attestatsiya', icon: DIRECTION_ICONS.attestatsiya, tone: 'from-lavender-300/70 to-white', href: '/attestatsiya' },
  { slug: 'dasturlash', icon: DIRECTION_ICONS.dasturlash, tone: 'from-brand-100 to-white' },
  { slug: 'it', icon: DIRECTION_ICONS.it, tone: 'from-sand-300/60 to-white' },
  { slug: 'kiberxavfsizlik', icon: DIRECTION_ICONS.kiberxavfsizlik, tone: 'from-rose-300/50 to-white' },
  { slug: 'tillar', icon: DIRECTION_ICONS.tillar, tone: 'from-lavender-300/70 to-white' },
  { slug: 'matematika', icon: DIRECTION_ICONS.matematika, tone: 'from-sand-300/60 to-white' },
  { slug: 'dizayn', icon: DIRECTION_ICONS.dizayn, tone: 'from-rose-300/50 to-white' },
  { slug: 'boshqa', icon: DIRECTION_ICONS.boshqa, tone: 'from-brand-100 to-white' },
]

export const directionHref = (d: Direction) => d.href ?? `/talim/${d.slug}`
export const findDirection = (slug: string | undefined) => DIRECTIONS.find((d) => d.slug === slug)
