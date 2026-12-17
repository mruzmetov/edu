import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiPost } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useApi } from '../lib/useApi'
import { courseCover } from '../lib/images'

interface CourseDetail {
  course: { id: number; slug: string; title: string; description: string | null; category: string; coverUrl: string | null }
  enrolled: boolean
  labs: {
    id: number
    title: string
    summary: string | null
    hasVideo: boolean
    hasSlides: boolean
    questionCount: number
    progress: { video: boolean; slides: boolean; test: boolean; bestScore: number | null }
  }[]
}

function Check({ on, label }: { on: boolean; label: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${on ? 'bg-emerald-500/15 text-emerald-700' : 'bg-ink-100/5 text-ink-500'}`}>
      {on ? '✓ ' : ''}
      {label}
    </span>
  )
}

export function CoursePage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { data, error, reload } = useApi<CourseDetail>(`/courses/${slug}?lang=${i18n.language}`)
  const [busy, setBusy] = useState(false)

  if (error) return <p className="mx-auto max-w-7xl px-5 py-20 text-ink-300">{t('courses.notFound')}</p>
  if (!data) return <div className="mx-auto mt-14 h-64 max-w-7xl animate-pulse rounded-3xl bg-ink-900" />

  const { course, labs, enrolled } = data
  const enroll = async () => {
    setBusy(true)
    await apiPost(`/courses/${course.id}/enroll`).catch(() => {})
    setBusy(false)
    reload()
  }

  return (
    <section className="mx-auto max-w-5xl px-5 py-14">
      <div className="relative overflow-hidden rounded-3xl">
        <img src={courseCover(course.category, course.coverUrl)} alt="" width={800} height={450} className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1d1a33]/90 via-[#1d1a33]/55 to-[#1d1a33]/20" />
        <div className="relative px-6 pt-28 pb-7 sm:px-9 sm:pt-36">
          <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold tracking-wide text-brand-600 uppercase">{course.category}</span>
          <h1 className="mt-3 text-3xl font-extrabold text-white sm:text-4xl">{course.title}</h1>
        </div>
      </div>
      {course.description && <p className="mt-4 max-w-3xl leading-relaxed text-ink-300">{course.description}</p>}
      <div className="mt-6">
        {!user ? (
          <Link to="/kirish" className="inline-block rounded-full bg-brand-500 px-5 py-2.5 text-sm font-bold text-white">
            {t('courses.loginToEnroll')}
          </Link>
        ) : enrolled ? (
          <span className="inline-block rounded-full bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-700">✓ {t('courses.enrolled')}</span>
        ) : (
          <button type="button" disabled={busy} onClick={enroll} className="rounded-full bg-brand-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-400 disabled:opacity-60">
            {t('courses.enroll')}
          </button>
        )}
      </div>

      <h2 className="mt-12 text-xl font-bold text-ink-100">{t('courses.contents')}</h2>
      <ol className="mt-4 space-y-3">
        {labs.map((l, i) => (
          <li key={l.id} className="flex flex-col gap-3 rounded-2xl border border-ink-100/10 bg-ink-900 p-5 sm:flex-row sm:items-center">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-500/15 font-bold text-brand-600">{i + 1}</span>
            <div className="flex-1">
              <h3 className="font-bold text-ink-100">{l.title}</h3>
              {l.summary && <p className="mt-1 text-sm text-ink-300">{l.summary}</p>}
              {user && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {l.hasVideo && <Check on={l.progress.video} label={t('lab.tabs.video')} />}
                  {l.hasSlides && <Check on={l.progress.slides} label={t('lab.tabs.slides')} />}
                  {l.questionCount > 0 && (
                    <Check on={l.progress.test} label={`${t('lab.tabs.test')}${l.progress.bestScore !== null ? ` ${l.progress.bestScore}%` : ''}`} />
                  )}
                </div>
              )}
            </div>
            <Link
              to={user ? `/lab/${l.id}` : '/kirish'}
              className="rounded-full border border-ink-100/20 px-4 py-2 text-center text-sm font-semibold text-ink-100 hover:border-brand-400"
            >
              {t('courses.open')}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
