import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, buttonClass, cx } from '../ui'
import { Icon } from '../icons/Icon'
import { useCatalog } from '../../lib/catalog'
import { formatSum } from '../../../../shared/money'

export interface CourseCardData {
  id: number
  slug: string
  title: string
  description: string | null
  category: string
  coverUrl: string | null
  labCount: number
  studentCount: number
  /** So'mda; 0 bo'lsa bepul. Berilmasa narx belgisi ko'rsatilmaydi */
  price?: number
}

/**
 * Kurs kartochkasi (katalog namunasidagi tuzilma): muqova yoki lilak gradient, yo'nalish belgisi,
 * sarlavha, 2 qatorli tavsif, meta va to'liq kenglikdagi tugma. Butun kartochka bitta havola.
 */
export function CourseCard({ course: c, as: Heading = 'h2' }: { course: CourseCardData; as?: 'h2' | 'h3' }) {
  const { t, i18n } = useTranslation()
  const cat = useCatalog()
  return (
    <Link
      data-reveal
      to={`/kurslar/${c.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-3xl border border-ink-100/8 bg-ink-900 shadow-card transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-pop motion-reduce:transition-none motion-reduce:hover:translate-y-0"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-gradient-to-br from-lavender-300 via-brand-100 to-rose-300/70">
        {c.coverUrl ? (
          <img src={c.coverUrl} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-[1.03] motion-reduce:transition-none" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-brand-500/60" aria-hidden="true">
            <Icon name="book" className="size-14" strokeWidth={1.3} />
          </span>
        )}
        <Badge className="absolute top-3 left-3 shadow-sm">{cat.labelOf(c.category)}</Badge>
        {c.price !== undefined && (
          <span className={cx('absolute top-3 right-3 rounded-full bg-ink-900 px-2.5 py-1 text-[11px] leading-none font-bold shadow-sm', c.price > 0 ? 'text-brand-700' : 'text-emerald-800')}>
            {c.price > 0 ? formatSum(c.price, i18n.language) : t('courses.free')}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <Heading className="text-lg leading-snug font-bold text-ink-100 group-hover:text-brand-700">{c.title}</Heading>
        {c.description && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-500">{c.description}</p>}
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-ink-500">
          <li className="inline-flex items-center gap-1.5">
            <Icon name="flask" className="size-4 text-brand-500" />
            {t('courses.labs', { count: c.labCount })}
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Icon name="users" className="size-4 text-brand-500" />
            {t('courses.students', { count: c.studentCount })}
          </li>
        </ul>
        <div className="mt-auto pt-5">
          <span className={cx(buttonClass({ variant: 'soft', block: true }), 'group-hover:bg-brand-500 group-hover:text-white')}>
            {t('pub.courses.details')}
            <Icon name="arrowRight" className="size-4" />
          </span>
        </div>
      </div>
    </Link>
  )
}

/** Kurs kartochkasi o'rnidagi yuklanish skeleti */
export function CourseCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-ink-100/8 bg-ink-900 shadow-card" aria-hidden="true">
      <div className="aspect-[16/9] animate-pulse bg-ink-800" />
      <div className="space-y-3 p-5">
        <div className="h-5 w-3/4 animate-pulse rounded-full bg-ink-800" />
        <div className="h-4 w-full animate-pulse rounded-full bg-ink-800" />
        <div className="h-4 w-2/3 animate-pulse rounded-full bg-ink-800" />
        <div className="mt-5 h-10 w-full animate-pulse rounded-full bg-ink-800" />
      </div>
    </div>
  )
}
