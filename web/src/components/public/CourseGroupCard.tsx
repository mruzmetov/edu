import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, cx } from '../ui'
import { Icon } from '../icons/Icon'
import { useApi } from '../../lib/useApi'
import { useCatalog } from '../../lib/catalog'
import { groupOf, groupOptions, type CourseGroup } from '../../lib/courseGroups'
import { formatSum } from '../../../../shared/money'
import type { CourseCardData } from './CourseCard'

/** Bir mavzu, bir necha til: kurs kartochkasi bilan bir xil ko'rinish, lekin tugma o'rnida tillar turadi */
export function CourseGroupCard({ group, options, as: Heading = 'h2' }: { group: CourseGroup; options: { lang: string; course: CourseCardData }[]; as?: 'h2' | 'h3' }) {
  const { t, i18n } = useTranslation()
  const cat = useCatalog()
  const title = t(`pub.courseGroups.${group.id}.title`)
  const cover = options.find((o) => o.course.coverUrl)?.course.coverUrl
  const free = options.every((o) => o.course.price === 0)
  return (
    <article data-reveal className="flex h-full flex-col overflow-hidden rounded-3xl border border-ink-700 bg-ink-900 shadow-card">
      <div className="relative aspect-[16/9] overflow-hidden bg-gradient-to-br from-sky-300 via-brand-100 to-teal-200/70">
        {cover ? (
          <img src={cover} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-brand-500/60" aria-hidden="true">
            <Icon name="keyboard" className="size-14" strokeWidth={1.3} />
          </span>
        )}
        <Badge className="absolute top-3 left-3 shadow-sm">{cat.labelOf(options[0].course.category)}</Badge>
        {free && <span className="absolute top-3 right-3 rounded-full bg-ink-900 px-2.5 py-1 text-[11px] leading-none font-bold text-emerald-800 shadow-sm">{t('courses.free')}</span>}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <Heading className="text-lg leading-snug font-bold text-ink-100">{title}</Heading>
        <p className="mt-2 text-sm leading-relaxed text-ink-500">{t(`pub.courseGroups.${group.id}.text`)}</p>
        <div className="mt-auto pt-5">
          <p className="text-xs font-semibold text-ink-500">{t('pub.courseGroups.choose')}</p>
          <ul className="mt-2 space-y-2">
            {options.map(({ lang, course }) => (
              <li key={lang}>
                <Link
                  to={`/kurslar/${course.slug}`}
                  aria-label={`${title}: ${t(`pub.courseGroups.languages.${lang}`)}`}
                  className="group flex min-h-11 items-center gap-3 rounded-2xl bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-700 transition hover:bg-brand-500 hover:text-white"
                >
                  <span className="flex-1">{t(`pub.courseGroups.languages.${lang}`)}</span>
                  <span className="text-xs font-medium opacity-80">
                    {t('pub.courseGroups.lessons', { count: course.labCount })}
                    {!free && course.price !== undefined && ` · ${course.price > 0 ? formatSum(course.price, i18n.language) : t('courses.free')}`}
                  </span>
                  <Icon name="arrowRight" className="size-4 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </article>
  )
}

/** Kurs sahifasida: shu mavzuning boshqa tiliga o'tish. Guruhsiz kursda yoki boshqa til bo'lmasa hech narsa chiqmaydi */
export function CourseLanguageSwitch({ slug }: { slug: string }) {
  const { t, i18n } = useTranslation()
  const group = groupOf(slug)
  const { data } = useApi<{ data: CourseCardData[] }>(group ? `/courses?lang=${i18n.language}` : null)
  const options = group && data ? groupOptions(group, data.data) : []
  if (!options.some((o) => o.course.slug !== slug)) return null
  return (
    <nav aria-label={t('pub.courseGroups.choose')} className="mt-6 flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-ink-500">{t('pub.courseGroups.choose')}</span>
      {options.map(({ lang, course }) => {
        const on = course.slug === slug
        return (
          <Link
            key={lang}
            to={`/kurslar/${course.slug}`}
            aria-current={on ? 'page' : undefined}
            className={cx('inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold transition', on ? 'bg-brand-500 text-white' : 'border border-ink-700 bg-ink-900 text-ink-300 hover:border-brand-300 hover:text-brand-700')}
          >
            {t(`pub.courseGroups.languages.${lang}`)}
          </Link>
        )
      })}
    </nav>
  )
}
