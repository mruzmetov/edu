import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../lib/auth'
import { useApi } from '../lib/useApi'
import { subjectImage } from '../lib/images'

interface SubjectDetail {
  subject: { id: number; slug: string; name: string; description: string | null; category: string; icon: string | null }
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

export function SubjectPage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { data, error } = useApi<SubjectDetail>(`/attestation/subjects/${slug}?lang=${i18n.language}`)

  if (error) return <p className="mx-auto max-w-7xl px-5 py-20 text-ink-300">{t('notFound.title')}</p>
  if (!data) return <div className="mx-auto mt-14 h-64 max-w-5xl animate-pulse rounded-3xl bg-ink-900" />
  const { subject, labs } = data

  return (
    <section className="mx-auto max-w-5xl px-5 py-12">
      <Link to="/attestatsiya" className="text-sm font-semibold text-brand-600 hover:underline">
        ← {t('attestation.back')}
      </Link>
      <div className="relative mt-4 overflow-hidden rounded-3xl">
        <img src={subjectImage(subject.slug)} alt="" width={800} height={450} className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1d1a33]/90 via-[#1d1a33]/55 to-[#1d1a33]/15" />
        <div className="relative flex items-center gap-4 px-6 pt-28 pb-7 sm:px-8 sm:pt-36">
          <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-white/90 text-3xl" aria-hidden="true">
            {subject.icon ?? '📘'}
          </span>
          <div>
            <p className="text-xs font-bold tracking-wide text-white/80 uppercase">{subject.category}</p>
            <h1 className="text-3xl font-extrabold text-white sm:text-4xl">{subject.name}</h1>
          </div>
        </div>
      </div>
      {subject.description && <p className="mt-4 max-w-3xl text-ink-300">{subject.description}</p>}
      {!user && <p className="mt-6 rounded-2xl bg-brand-500/10 px-4 py-3 text-sm text-brand-600">{t('attestation.loginHint')}</p>}

      {labs.length === 0 ? (
        <p className="mt-10 rounded-2xl border border-dashed border-ink-100/10 p-10 text-center text-ink-500">{t('attestation.empty')}</p>
      ) : (
        <ol className="mt-8 space-y-3">
          {labs.map((l, i) => (
            <li key={l.id} className="flex flex-col gap-3 rounded-2xl border border-ink-100/10 bg-ink-900 p-5 sm:flex-row sm:items-center">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-500/15 font-bold text-brand-600">{i + 1}</span>
              <div className="flex-1">
                <h2 className="font-bold text-ink-100">{l.title}</h2>
                {l.summary && <p className="mt-1 text-sm text-ink-300">{l.summary}</p>}
                {user && (
                  <p className="mt-2 text-xs text-ink-500">
                    {[
                      l.hasVideo && `${l.progress.video ? '✓' : '○'} ${t('lab.tabs.video')}`,
                      l.hasSlides && `${l.progress.slides ? '✓' : '○'} ${t('lab.tabs.slides')}`,
                      l.questionCount > 0 && `${l.progress.test ? '✓' : '○'} ${t('lab.tabs.test')}${l.progress.bestScore !== null ? ` ${l.progress.bestScore}%` : ''}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                )}
              </div>
              <Link to={user ? `/lab/${l.id}` : '/kirish'} className="rounded-full border border-ink-100/20 px-4 py-2 text-center text-sm font-semibold text-ink-100 hover:border-brand-400">
                {t('courses.open')}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
