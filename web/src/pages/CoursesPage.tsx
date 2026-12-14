import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApi } from '../lib/useApi'
import { courseCover } from '../lib/images'

interface CourseCard {
  id: number
  slug: string
  title: string
  description: string | null
  category: string
  coverUrl: string | null
  labCount: number
  studentCount: number
}

export function CoursesPage() {
  const { t, i18n } = useTranslation()
  const { data, loading } = useApi<{ data: CourseCard[] }>(`/courses?lang=${i18n.language}`)

  return (
    <section className="mx-auto max-w-7xl px-5 py-14">
      <h1 className="text-4xl font-extrabold text-ink-100">{t('courses.title')}</h1>
      <p className="mt-3 text-ink-300">{t('courses.lead')}</p>
      {loading && !data ? (
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-3xl bg-ink-900" />
          ))}
        </div>
      ) : data?.data.length ? (
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.data.map((c) => (
            <li key={c.id}>
              <Link
                to={`/kurslar/${c.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-3xl border border-ink-100/10 bg-ink-900 transition hover:border-brand-400/60"
              >
                <div className="relative aspect-[16/9] overflow-hidden bg-gradient-to-br from-lavender-300 via-rose-300/50 to-sand-300/60">
                  <img
                    src={courseCover(c.category, c.coverUrl)}
                    alt=""
                    loading="lazy"
                    width={800}
                    height={450}
                    className="size-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-ink-950/80 px-3 py-1 text-[11px] font-bold tracking-wide text-brand-600 uppercase">
                    {c.category}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h2 className="text-lg font-bold text-ink-100 group-hover:text-brand-600">{c.title}</h2>
                  {c.description && <p className="mt-2 line-clamp-2 text-sm text-ink-300">{c.description}</p>}
                  <p className="mt-auto pt-4 text-xs text-ink-500">
                    {t('courses.labs', { count: c.labCount })} · {t('courses.students', { count: c.studentCount })}
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-10 rounded-2xl border border-dashed border-ink-100/10 p-10 text-center text-ink-500">{t('courses.empty')}</p>
      )}
    </section>
  )
}
