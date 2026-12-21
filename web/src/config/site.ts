import type { IconName } from '../components/icons/Icon'

/**
 * Sayt tuzilishining yagona manbai: menyu, footer ustunlari va ijtimoiy havolalar.
 * Havola yoki band qo'shish/o'zgartirish faqat shu faylda qilinadi (Header va Footer shu yerdan o'qiydi).
 */

/**
 * Sayt test (sinov) rejimida: bosh sahifa tepasida belgi ko'rsatiladi (components/home/TestModeNotice.tsx).
 * To'liq ishga tushganda false qiling.
 */
export const TEST_MODE = true

export const TELEGRAM_CHANNEL_URL = 'https://t.me/+mZuxhi2pV8FkM2Qy'
/** Platformani ishlab chiqqan firma: footerda logo va nomi bilan ko'rsatiladi. Sayti bo'lsa, url ga yozing */
export const DEVELOPER = {
  name: 'Try Merge',
  suffix: 'Development',
  mark: '/brand/trymerge-mark-112.webp',
  url: undefined as string | undefined,
}

export interface NavLinkItem {
  to: string
  key: string // i18n kaliti
  icon?: IconName
}

/**
 * Header: "Kurslar" mega-menyusi va maqsad bo'limlari (Attestatsiya, Abituriyentlar) config/catalog.ts dan quriladi.
 * Bu havola headerning o'ng tomonida kichik matn bo'lib turadi (kurs olib boruvchilar uchun sahifa).
 */
export const TEACH_LINK: NavLinkItem = { to: '/oqituvchilar', key: 'nav.teach', icon: 'users' }

/** Abituriyentlar bo'limi havolasi (katalogdagi "applicants" bo'limining o'zbekcha nomi) */
export const APPLICANTS_HREF = '/kurslar?yonalish=Abituriyentlar'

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
      { to: APPLICANTS_HREF, key: 'nav.applicants' },
      { to: TEACH_LINK.to, key: TEACH_LINK.key },
    ],
  },
  {
    titleKey: 'footer.learners',
    links: [
      { to: '/panel', key: 'footer.dashboard' },
      { to: '/kalendar', key: 'nav.calendar' },
      { to: '/qanday-ishlaydi', key: 'nav.howItWorks' },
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
