/**
 * Saytdagi rasmlar: web/public/img/ ichida (WebP, Unsplash License).
 * Manbalar ro'yxati: docs/IMAGES.md
 */

const COURSE_COVERS = new Set([
  'dasturlash',
  'ingliz-tili',
  'matematika',
  'dizayn',
  'biznes',
  'rus-tili',
  'fizika',
  'abituriyentlar',
  'kiberxavfsizlik',
  'attestatsiya',
])

/** Kategoriya yo'nalishlari uchun sinonimlar (admin erkin matn kiritadi) */
const COURSE_ALIASES: Record<string, string> = {
  it: 'dasturlash',
  python: 'dasturlash',
  'veb-dasturlash': 'dasturlash',
  programming: 'dasturlash',
  english: 'ingliz-tili',
  ingliz: 'ingliz-tili',
  rus: 'rus-tili',
  math: 'matematika',
  design: 'dizayn',
  business: 'biznes',
  physics: 'fizika',
  kiber: 'kiberxavfsizlik',
  cybersecurity: 'kiberxavfsizlik',
  abituriyent: 'abituriyentlar',
}

const SUBJECTS = new Set([
  'boshlangich-talim',
  'maktabgacha-talim',
  'jismoniy-madaniyat',
  'musiqa',
  'tasviriy-sanat',
  'matematika',
  'fizika',
  'informatika',
  'kimyo',
  'biologiya',
  'geografiya',
  'tarix',
  'ona-tili',
  'ingliz-tili',
  'rus-tili',
  'texnologiya',
])

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/['ʻʼ`‘’]/g, '')
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Kurs muqovasi: admin bergan rasm, bo'lmasa kategoriyaga mos rasm */
export function courseCover(category: string | null | undefined, coverUrl?: string | null) {
  if (coverUrl) return coverUrl
  const key = slugify(category ?? '')
  const hit = COURSE_COVERS.has(key) ? key : COURSE_ALIASES[key]
  return `/img/courses/${hit ?? 'boshqa'}.webp`
}

/** Attestatsiya fani rasmi (slug bo'yicha), bo'lmasa umumiy rasm */
export function subjectImage(slug: string) {
  return SUBJECTS.has(slug) ? `/img/subjects/${slug}.webp` : '/img/courses/attestatsiya.webp'
}

export const ATTESTATION_HERO = '/img/banners/attestatsiya-hero.webp'
