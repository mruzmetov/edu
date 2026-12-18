import type { IconName } from '../components/icons/Icon'

/**
 * Sayt tuzilishining yagona manbai: menyu, footer ustunlari va ijtimoiy havolalar.
 * Havola yoki band qo'shish/o'zgartirish faqat shu faylda qilinadi (Header va Footer shu yerdan o'qiydi).
 */

export const TELEGRAM_CHANNEL_URL = 'https://t.me/trymerge1'

export interface NavLinkItem {
  to: string
  key: string // i18n kaliti
  icon?: IconName
}

/** Header'dagi asosiy menyu. "Yo'nalishlar" ochiladigan menyu (kategoriyalar) bo'lib chiqadi. */
export const MAIN_NAV: NavLinkItem[] = [
  { to: '/kurslar', key: 'nav.courses', icon: 'book' },
  { to: '/attestatsiya', key: 'nav.attestation', icon: 'award' },
  { to: '/qanday-ishlaydi', key: 'nav.howItWorks', icon: 'sparkle' },
  { to: '/oqituvchilar', key: 'nav.forTeachers', icon: 'users' },
  { to: '/yordam', key: 'nav.help', icon: 'help' },
]

/** Yo'nalish (kategoriya) sahifasi: /kurslar?yonalish=<nom>; Attestatsiya o'z bo'limiga olib boradi */
export function directionHref(name: string): string {
  return name.toLowerCase() === 'attestatsiya' || name.toLowerCase() === 'аттестация'
    ? '/attestatsiya'
    : `/kurslar?yonalish=${encodeURIComponent(name)}`
}

export interface FooterColumn {
  titleKey: string
  links: NavLinkItem[]
}

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    titleKey: 'footer.platform',
    links: [
      { to: '/kurslar', key: 'nav.courses' },
      { to: '/yonalishlar', key: 'nav.directions' },
      { to: '/attestatsiya', key: 'nav.attestation' },
      { to: '/qanday-ishlaydi', key: 'nav.howItWorks' },
    ],
  },
  {
    titleKey: 'footer.learners',
    links: [
      { to: '/panel', key: 'footer.dashboard' },
      { to: '/kalendar', key: 'nav.calendar' },
      { to: '/oqituvchilar', key: 'nav.forTeachers' },
      { to: '/yordam', key: 'nav.help' },
    ],
  },
]

export interface SocialLink {
  id: 'telegram'
  href: string
  labelKey: string
}

/** Ijtimoiy tarmoqlar (footer'dagi ikonkalar qatori). Yangi tarmoq qo'shilsa, SocialIcon ga ham ikonka qo'shiladi. */
export const SOCIAL_LINKS: SocialLink[] = [{ id: 'telegram', href: TELEGRAM_CHANNEL_URL, labelKey: 'nav.telegram' }]
