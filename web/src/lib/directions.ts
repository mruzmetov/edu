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
  { slug: 'attestatsiya', icon: DIRECTION_ICONS.attestatsiya, tone: 'bg-lavender-100', href: '/attestatsiya' },
  { slug: 'dasturlash', icon: DIRECTION_ICONS.dasturlash, tone: 'bg-lavender-100' },
  { slug: 'it', icon: DIRECTION_ICONS.it, tone: 'bg-lavender-100' },
  { slug: 'kiberxavfsizlik', icon: DIRECTION_ICONS.kiberxavfsizlik, tone: 'bg-lavender-100' },
  { slug: 'tillar', icon: DIRECTION_ICONS.tillar, tone: 'bg-lavender-100' },
  { slug: 'matematika', icon: DIRECTION_ICONS.matematika, tone: 'bg-lavender-100' },
  { slug: 'dizayn', icon: DIRECTION_ICONS.dizayn, tone: 'bg-lavender-100' },
  { slug: 'boshqa', icon: DIRECTION_ICONS.boshqa, tone: 'bg-lavender-100' },
]

export const directionHref = (d: Direction) => d.href ?? `/talim/${d.slug}`
export const findDirection = (slug: string | undefined) => DIRECTIONS.find((d) => d.slug === slug)
