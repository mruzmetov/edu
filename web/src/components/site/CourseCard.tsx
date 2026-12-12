import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { findDirection } from '../../lib/directions'
import { formatPrice } from '../../lib/format'

export interface CourseSummary {
  id: number
  slug: string
  title: string
  description: string | null
  category: string
  coverUrl: string | null
  price: number
  level: string | null
  durationText: string | null
  labCount: number
  studentCount: number
}

export function CourseCard({ c }: { c: CourseSummary }) {
  const { t } = useTranslation()
  const dir = findDirection(c.category)
  return (
    <Link
      to={`/kurslar/${c.slug}`}
      className="group flex flex-col overflow-hidden rounded-3xl border border-ink-100/10 bg-ink-900 shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-500/10"
    >
      <div className={`relative grid aspect-[16/9] place-items-center bg-gradient-to-br ${dir?.tone ?? 'from-lavender-300 to-white'}`}>
        {c.coverUrl ? (
          <img src={c.coverUrl} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" />
        ) : (
          <span className="text-5xl" aria-hidden="true">
            {dir?.icon ?? '📘'}
          </span>
        )}
        <span
          className={`absolute top-3 right-3 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${c.price > 0 ? 'bg-ink-900 text-ink-100' : 'bg-emerald-500 text-white'}`}
        >
          {c.price > 0 ? formatPrice(c.price) : t('course.free')}
        </span>
        {dir && (
          <span className="absolute bottom-3 left-3 rounded-full bg-ink-900/90 px-3 py-1 text-[11px] font-bold tracking-wide text-brand-600 uppercase">
            {t(`directions.${dir.slug}`)}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg leading-snug font-bold text-ink-100 group-hover:text-brand-600">{c.title}</h3>
        {c.description && <p className="mt-2 line-clamp-2 text-sm text-ink-300">{c.description}</p>}
        <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-xs text-ink-500">
          <span>🧪 {t('courses.labs', { count: c.labCount })}</span>
          {c.durationText && <span>⏱ {c.durationText}</span>}
          {c.level && <span>📶 {t(`course.levels.${c.level}`)}</span>}
        </div>
      </div>
    </Link>
  )
}
