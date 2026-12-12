/** Ta'lim yo'nalishlari. Kurs "category" maydoni shu slug'lardan biri bo'ladi. */
export interface Direction {
  slug: string
  icon: string
  /** Kartochka foni uchun Tailwind sinfi (palitra ranglari) */
  tone: string
  /** Alohida sahifaga olib boradi (masalan Attestatsiya) */
  href?: string
}

export const DIRECTIONS: Direction[] = [
  { slug: 'attestatsiya', icon: '🎓', tone: 'from-lavender-300/70 to-white', href: '/attestatsiya' },
  { slug: 'dasturlash', icon: '💻', tone: 'from-brand-100 to-white' },
  { slug: 'it', icon: '🖥️', tone: 'from-sand-300/60 to-white' },
  { slug: 'kiberxavfsizlik', icon: '🛡️', tone: 'from-rose-300/50 to-white' },
  { slug: 'tillar', icon: '🌍', tone: 'from-lavender-300/70 to-white' },
  { slug: 'matematika', icon: '📐', tone: 'from-sand-300/60 to-white' },
  { slug: 'dizayn', icon: '🎨', tone: 'from-rose-300/50 to-white' },
  { slug: 'boshqa', icon: '✨', tone: 'from-brand-100 to-white' },
]

export const directionHref = (d: Direction) => d.href ?? `/talim/${d.slug}`
export const findDirection = (slug: string | undefined) => DIRECTIONS.find((d) => d.slug === slug)
