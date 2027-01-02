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
  'it-va-dasturlash': 'dasturlash',
  'web-dasturlash': 'dasturlash',
  'veb-dasturlash': 'dasturlash',
  backend: 'dasturlash',
  python: 'dasturlash',
  'mobil-dasturlash': 'dasturlash',
  'sun-iy-intellekt': 'dasturlash',
  'suniy-intellekt': 'dasturlash',
  programming: 'dasturlash',
  'grafik-dizayn': 'dizayn',
  'ui-ux-dizayn': 'dizayn',
  design: 'dizayn',
  'xorijiy-tillar': 'ingliz-tili',
  'ielts-cefr': 'ingliz-tili',
  english: 'ingliz-tili',
  'aniq-va-tabiiy-fanlar': 'matematika',
  math: 'matematika',
  physics: 'fizika',
  'biznes-va-marketing': 'biznes',
  tadbirkorlik: 'biznes',
  'marketing-va-smm': 'biznes',
  business: 'biznes',
  pedagogika: 'attestatsiya',
  'fan-metodikasi': 'attestatsiya',
  'raqamli-talim': 'attestatsiya',
  'boshlangich-talim': 'attestatsiya',
  'dtm-testlari': 'abituriyentlar',
  'milliy-sertifikat': 'abituriyentlar',
  abituriyent: 'abituriyentlar',
  cybersecurity: 'kiberxavfsizlik',
}

/** Fan nomlari: attestatsiya fanlari rasmlaridan foydalanadi */
const COURSE_SUBJECTS = new Set(['kimyo', 'biologiya'])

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
  if (COURSE_SUBJECTS.has(key)) return `/img/subjects/${key}.webp`
  const hit = COURSE_COVERS.has(key) ? key : COURSE_ALIASES[key]
  return `/img/courses/${hit ?? 'boshqa'}.webp`
}

/** Attestatsiya fani rasmi (slug bo'yicha), bo'lmasa umumiy rasm */
export function subjectImage(slug: string) {
  return SUBJECTS.has(slug) ? `/img/subjects/${slug}.webp` : '/img/courses/attestatsiya.webp'
}
