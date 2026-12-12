import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PageHero } from '../components/site/PageHero'
import { CourseCard, type CourseSummary } from '../components/site/CourseCard'
import { useApi } from '../lib/useApi'
import { DIRECTIONS, directionHref, findDirection } from '../lib/directions'
import { LuArrowRight } from 'react-icons/lu'

/** /talim: barcha yo'nalishlar; /talim/:slug: shu yo'nalishdagi kurslar */
export function TalimPage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const { data } = useApi<{ data: CourseSummary[] }>(`/courses?lang=${i18n.language}`)
  const counts = new Map<string, number>()
  data?.data.forEach((c) => counts.set(c.category, (counts.get(c.category) ?? 0) + 1))

  const dir = findDirection(slug)
  if (slug && !dir)
    return (
      <section className="mx-auto max-w-3xl px-5 py-24 text-center text-ink-300">
        {t('directions.notFound')}{' '}
        <Link to="/talim" className="font-semibold text-brand-600">
          {t('nav.allDirections')}
        </Link>
      </section>
    )

  if (dir) {
    const list = (data?.data ?? []).filter((c) => c.category === dir.slug)
    return (
      <>
        <PageHero icon={dir.icon} title={t(`directions.${dir.slug}`)} lead={t(`directions.${dir.slug}Desc`)} crumbs={[{ to: '/talim', label: t('nav.education') }, { label: t(`directions.${dir.slug}`) }]} />
        <section className="mx-auto max-w-7xl px-5 py-14">
          {!data ? (
            <div className="grid gap-6 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-80 animate-pulse rounded-3xl bg-ink-800" />)}</div>
          ) : list.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-ink-100/15 p-10 text-center text-ink-300">
              {t('courses.empty')}{' '}
              <Link to="/kurslar" className="font-semibold text-brand-600">
                {t('home.allCourses')} <LuArrowRight className="inline-block size-4 align-[-0.2em]" aria-hidden="true" />
              </Link>
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((c) => (
                <CourseCard key={c.id} c={c} />
              ))}
            </div>
          )}
        </section>
      </>
    )
  }

  return (
    <>
      <PageHero title={t('directions.title')} lead={t('directions.lead')} crumbs={[{ label: t('nav.education') }]} />
      <section className="mx-auto grid max-w-7xl gap-5 px-5 py-14 sm:grid-cols-2 lg:grid-cols-4">
        {DIRECTIONS.map((d) => (
          <Link key={d.slug} to={directionHref(d)} className={`group rounded-3xl border border-ink-100/10 bg-gradient-to-br p-6 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-500/10 ${d.tone}`}>
            <span className="grid size-12 place-items-center rounded-2xl bg-ink-900 text-brand-600 shadow-sm" aria-hidden="true">
              <d.icon className="size-6" />
            </span>
            <h2 className="mt-5 text-lg font-bold text-ink-100">{t(`directions.${d.slug}`)}</h2>
            <p className="mt-1 text-sm text-ink-300">{t(`directions.${d.slug}Desc`)}</p>
            {!d.href && <p className="mt-4 text-xs font-semibold text-ink-500">{t('directions.courses', { count: counts.get(d.slug) ?? 0 })}</p>}
          </Link>
        ))}
      </section>
    </>
  )
}
