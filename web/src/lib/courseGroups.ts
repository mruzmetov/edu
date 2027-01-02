/**
 * Bir mavzuning til bo'yicha alohida kurslari katalogda bitta karta bo'lib ko'rinadi: o'quvchi kartada tilni tanlaydi.
 * Birlashtirish faqat ko'rinishda: darslar, qulf, natija va sertifikat har kursda alohida, manzillari ham o'zgarmaydi.
 * Yangi til qo'shish: kurs slug'ini options ga, nomini tarjimalardagi pub.courseGroups.languages ga yozish.
 */
export interface CourseGroup {
  /** Tarjima kaliti: pub.courseGroups.<id>.title va .text */
  id: string
  options: readonly { slug: string; lang: string }[]
}
export const COURSE_GROUPS: readonly CourseGroup[] = [
  {
    id: 'typing',
    options: [
      { slug: 'klaviatura-ozbekcha', lang: 'uz' },
      { slug: 'klaviatura-ruscha', lang: 'ru' },
      { slug: 'klaviatura-inglizcha', lang: 'en' },
    ],
  },
]

export const groupOf = (slug: string | undefined): CourseGroup | undefined => COURSE_GROUPS.find((g) => g.options.some((o) => o.slug === slug))

/** Guruhning ro'yxatda bor kurslari, tillar tartibida */
export const groupOptions = <T extends { slug: string }>(group: CourseGroup, courses: readonly T[]): { lang: string; course: T }[] =>
  group.options.flatMap((o) => {
    const course = courses.find((c) => c.slug === o.slug)
    return course ? [{ lang: o.lang, course }] : []
  })

export type CatalogEntry<T> = { key: string; course: T; group?: undefined } | { key: string; group: CourseGroup; options: { lang: string; course: T }[] }

/**
 * Katalog ro'yxati: guruh birinchi kursining o'rnida turadi. Guruhdan bittasi qolgan bo'lsa (boshqalari saytdan olingan
 * yoki qidiruvga mos kelmagan) u oddiy karta bo'lib chiqadi: tanlaydigan narsa yo'q.
 */
export function catalogEntries<T extends { slug: string }>(courses: readonly T[]): CatalogEntry<T>[] {
  const seen = new Set<string>()
  return courses.flatMap((course): CatalogEntry<T>[] => {
    const group = groupOf(course.slug)
    const options = group ? groupOptions(group, courses) : []
    if (!group || options.length < 2) return [{ key: course.slug, course }]
    if (seen.has(group.id)) return []
    seen.add(group.id)
    return [{ key: `group-${group.id}`, group, options }]
  })
}
