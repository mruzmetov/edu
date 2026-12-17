import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { pickIcon } from '../../lib/icons'
import { formatPrice } from '../../lib/format'
import { LuClock, LuFlaskConical, LuSignal } from 'react-icons/lu'
import { assetUrl } from '../../lib/asset'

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
  section: { slug: string; name: string | null; icon: string | null; coverUrl?: string | null } | null
  field: { slug: string; name: string | null } | null
}

export function CourseCard({ c }: { c: CourseSummary }) {
  const { t } = useTranslation()
  const Icon = pickIcon(c.section?.slug, c.section?.icon)
  // Kursning o'z rasmi bo'lmasa, bo'lim fon rasmi ishlatiladi
  const cover = c.coverUrl || c.section?.coverUrl
  return (
    <Link
      to={`/kurslar/${c.slug}`}
      className="group flex flex-col overflow-hidden rounded-3xl border border-ink-100/10 bg-ink-900 shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-500/10"
    >
      <div className={`relative grid aspect-[16/9] place-items-center bg-lavender-100`}>
        {cover ? (
          <img src={assetUrl(cover)} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" />
        ) : (
          <Icon className="size-14 text-brand-600/80" aria-hidden="true" />
        )}
        <span
          className={`absolute top-3 right-3 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${c.price > 0 ? 'bg-ink-900 text-ink-100' : 'bg-rose-500 text-ink-100'}`}
        >
          {c.price > 0 ? formatPrice(c.price) : t('course.free')}
        </span>
        {c.section && (
          <span className="absolute bottom-3 left-3 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-bold tracking-wide text-ink-100 uppercase">
            {c.section.name}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg leading-snug font-bold text-ink-100 group-hover:text-brand-600">{c.title}</h3>
        {c.description && <p className="mt-2 line-clamp-2 text-sm text-ink-300">{c.description}</p>}
        <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-xs text-ink-500">
          <span className="inline-flex items-center gap-1.5">
            <LuFlaskConical className="size-3.5" aria-hidden="true" /> {t('courses.labs', { count: c.labCount })}
          </span>
          {c.durationText && (
            <span className="inline-flex items-center gap-1.5">
              <LuClock className="size-3.5" aria-hidden="true" /> {c.durationText}
            </span>
          )}
          {c.level && (
            <span className="inline-flex items-center gap-1.5">
              <LuSignal className="size-3.5" aria-hidden="true" /> {t(`course.levels.${c.level}`)}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
