import type { PartKey } from './lessonParts'

interface LabLike {
  hasVideo: boolean
  hasSlides: boolean
  hasPractice?: boolean
  hasSim?: boolean
  questionCount: number
}

/** Kursda nechta darsda qaysi bo'lim bor; birorta darsda yo'q bo'lim ro'yxatga kirmaydi (masalan, hali qo'yilmagan video) */
export function courseParts(labs: readonly LabLike[]): { key: PartKey; count: number }[] {
  const has: [PartKey, (l: LabLike) => boolean][] = [
    ['video', (l) => l.hasVideo],
    ['slides', (l) => l.hasSlides],
    ['practice', (l) => !!l.hasPractice],
    ['test', (l) => l.questionCount > 0],
    ['sim', (l) => !!l.hasSim],
  ]
  return has.map(([key, test]) => ({ key, count: labs.filter(test).length })).filter((p) => p.count > 0)
}
