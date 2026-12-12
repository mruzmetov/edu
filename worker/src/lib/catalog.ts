import type { Locale } from '../../../shared/types'
import { localized } from './locale'

/** Kurs kartochkasi uchun SELECT (soha va bo'lim nomlari bilan). `WHERE` qismi chaqiruvchida. */
export const COURSE_SUMMARY_SQL = `SELECT c.*, s.slug AS section_slug, s.icon AS section_icon, s.cover_url AS section_cover, s.name_uz AS section_name_uz, s.name_ru AS section_name_ru,
       f.slug AS field_slug, f.name_uz AS field_name_uz, f.name_ru AS field_name_ru,
       (SELECT COUNT(*) FROM labs l WHERE l.course_id = c.id AND l.is_published = 1) AS lab_count,
       (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count
  FROM courses c
  LEFT JOIN field_sections s ON s.id = c.section_id
  LEFT JOIN fields f ON f.id = s.field_id`

type Row = Record<string, unknown>

/** Kurs bo'limi va sohasi (bo'lim tanlanmagan bo'lsa null) */
export function courseSection(r: Row, locale: Locale) {
  if (!r.section_slug) return { section: null, field: null }
  return {
    section: { slug: r.section_slug as string, icon: (r.section_icon as string | null) ?? null, coverUrl: (r.section_cover as string | null) ?? null, name: localized({ name_uz: r.section_name_uz, name_ru: r.section_name_ru }, 'name', locale) },
    field: { slug: r.field_slug as string, name: localized({ name_uz: r.field_name_uz, name_ru: r.field_name_ru }, 'name', locale) },
  }
}

export function courseSummary(r: Row, locale: Locale) {
  return {
    id: r.id,
    slug: r.slug,
    title: localized(r, 'title', locale),
    description: localized(r, 'description', locale),
    category: r.category,
    coverUrl: r.cover_url,
    price: r.price ?? 0,
    level: r.level,
    durationText: r.duration_text,
    labCount: r.lab_count,
    studentCount: r.student_count,
    ...courseSection(r, locale),
  }
}

export function sectionView(r: Row, locale: Locale) {
  return {
    id: r.id,
    slug: r.slug,
    name: localized(r, 'name', locale),
    description: localized(r, 'description', locale),
    icon: r.icon ?? null,
    coverUrl: r.cover_url ?? null,
  }
}
