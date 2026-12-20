import type { IconName } from '../components/icons/Icon'

/**
 * Kurslar katalogining yagona manbai: bo'lim → yo'nalish (2 daraja).
 *
 * - Kursning `category` maydoniga yo'nalishning O'ZBEKCHA nomi yoziladi (i18n: catalog.directions.<id>),
 *   masalan "Web dasturlash". Tarjima faqat ko'rsatish uchun.
 * - `legacy` — eski tekis ro'yxatdagi nomlar: shu nom bilan saqlangan kurslar va eski havolalar
 *   (/kurslar?yonalish=Dasturlash) tegishli bo'lim yoki yo'nalishga tushadi.
 * - Bo'lim yoki yo'nalish qo'shish: shu faylga id qo'shing va uz.json / ru.json dagi `catalog` ga nomini yozing.
 */
export interface CatalogDirectionDef {
  id: string
  legacy?: string[]
}

export interface CatalogGroupDef {
  id: string
  icon: IconName
  directions: CatalogDirectionDef[]
  legacy?: string[]
}

/** Fan (mavzu) bo'yicha bo'limlar */
export const SUBJECT_GROUPS: CatalogGroupDef[] = [
  {
    id: 'it',
    icon: 'monitor',
    legacy: ['Dasturlash'],
    directions: [
      { id: 'web' },
      { id: 'backend' },
      { id: 'python' },
      { id: 'mobile' },
      { id: 'cyber', legacy: ['Kiberxavfsizlik'] },
      { id: 'ai' },
    ],
  },
  { id: 'design', icon: 'image', legacy: ['Dizayn'], directions: [{ id: 'graphic' }, { id: 'uiux' }] },
  {
    id: 'languages',
    icon: 'globe',
    directions: [{ id: 'english', legacy: ['Ingliz tili'] }, { id: 'russian', legacy: ['Rus tili'] }, { id: 'ielts' }],
  },
  {
    id: 'sciences',
    icon: 'target',
    directions: [{ id: 'math', legacy: ['Matematika'] }, { id: 'physics', legacy: ['Fizika'] }, { id: 'chemistry' }, { id: 'biology' }],
  },
  { id: 'business', icon: 'trend', legacy: ['Biznes'], directions: [{ id: 'entrepreneurship' }, { id: 'marketing' }] },
  { id: 'pedagogy', icon: 'users', directions: [{ id: 'primary' }, { id: 'methodology' }, { id: 'digital' }] },
]

/**
 * Maqsad (auditoriya) bo'yicha bo'limlar: fanlar ro'yxatiga aralashtirilmaydi, menyuda alohida ustunda turadi.
 * `to` berilsa, bo'lim o'z sahifasiga olib boradi (Attestatsiya — alohida modul).
 */
export const GOAL_GROUPS: (CatalogGroupDef & { to?: string })[] = [
  { id: 'attestation', icon: 'award', to: '/attestatsiya', legacy: ['Attestatsiya'], directions: [] },
  { id: 'applicants', icon: 'target', legacy: ['Abituriyentlar'], directions: [{ id: 'dtm' }, { id: 'national' }] },
]

export const ALL_GROUPS: CatalogGroupDef[] = [...SUBJECT_GROUPS, ...GOAL_GROUPS]
