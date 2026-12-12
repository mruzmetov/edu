import type { IconType } from 'react-icons'
import {
  LuAtom,
  LuAward,
  LuBaby,
  LuBookMarked,
  LuBookOpen,
  LuBrush,
  LuCalculator,
  LuClapperboard,
  LuCode,
  LuDna,
  LuEarth,
  LuFlame,
  LuFlaskConical,
  LuGraduationCap,
  LuHeartPulse,
  LuLandmark,
  LuLanguages,
  LuMicroscope,
  LuMonitor,
  LuMusic,
  LuPalette,
  LuPersonStanding,
  LuPuzzle,
  LuRocket,
  LuShieldCheck,
  LuSigma,
  LuSparkles,
  LuSpeech,
  LuStar,
  LuTarget,
  LuTestTube,
  LuToyBrick,
  LuTrophy,
  LuWrench,
  LuZap,
  LuLaptop,
  LuRuler,
} from 'react-icons/lu'

/** Ta'lim yo'nalishlari ikonkalari (slug bo'yicha). */
export const DIRECTION_ICONS: Record<string, IconType> = {
  attestatsiya: LuGraduationCap,
  dasturlash: LuCode,
  it: LuMonitor,
  kiberxavfsizlik: LuShieldCheck,
  tillar: LuLanguages,
  matematika: LuSigma,
  dizayn: LuPalette,
  boshqa: LuSparkles,
}

/** Fan uchun tanlanadigan ikonkalar (admin paneldagi "Ikonka" maydoni shu kalitlardan birini saqlaydi). */
export const SUBJECT_ICON_CHOICES: Record<string, IconType> = {
  book: LuBookOpen,
  baby: LuBaby,
  toy: LuToyBrick,
  sport: LuPersonStanding,
  music: LuMusic,
  brush: LuBrush,
  ruler: LuRuler,
  sigma: LuSigma,
  calculator: LuCalculator,
  atom: LuAtom,
  laptop: LuLaptop,
  code: LuCode,
  flask: LuTestTube,
  dna: LuDna,
  earth: LuEarth,
  landmark: LuLandmark,
  literature: LuBookMarked,
  languages: LuLanguages,
  speech: LuSpeech,
  wrench: LuWrench,
  palette: LuPalette,
  heart: LuHeartPulse,
  puzzle: LuPuzzle,
}

/** Standart fanlar slug'i bo'yicha ikonka (bazada ikonka tanlanmagan bo'lsa). */
const SUBJECT_DEFAULTS: Record<string, string> = {
  'boshlangich-talim': 'baby',
  'maktabgacha-talim': 'toy',
  'jismoniy-madaniyat': 'sport',
  musiqa: 'music',
  'tasviriy-sanat': 'brush',
  matematika: 'ruler',
  fizika: 'atom',
  informatika: 'laptop',
  kimyo: 'flask',
  biologiya: 'dna',
  geografiya: 'earth',
  tarix: 'landmark',
  'ona-tili': 'literature',
  'ingliz-tili': 'languages',
  'rus-tili': 'speech',
  texnologiya: 'wrench',
}

/** Yutuqlar ikonkalari (yutuq id bo'yicha). */
export const ACHIEVEMENT_ICONS: Record<string, IconType> = {
  first_step: LuRocket,
  first_video: LuClapperboard,
  first_lab: LuFlaskConical,
  labs_5: LuMicroscope,
  perfect: LuTarget,
  streak_3: LuFlame,
  streak_7: LuZap,
  level_2: LuStar,
  level_5: LuTrophy,
}

export const directionIcon = (slug?: string | null): IconType => (slug && DIRECTION_ICONS[slug]) || LuBookOpen
/** Fan ikonkasi: avval admin tanlagan kalit, keyin slug bo'yicha standart, oxirida kitob. */
export const subjectIcon = (slug?: string | null, key?: string | null): IconType =>
  (key && SUBJECT_ICON_CHOICES[key]) || (slug && SUBJECT_ICON_CHOICES[SUBJECT_DEFAULTS[slug]]) || LuBookOpen
export const achievementIcon = (id: string): IconType => ACHIEVEMENT_ICONS[id] ?? LuAward
