import type { IconType } from 'react-icons'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError, apiPost } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useApi } from '../lib/useApi'
import { pickIcon } from '../lib/icons'
import { fieldHref, sectionHref } from '../lib/fields'
import { formatPrice } from '../lib/format'
import { PageHero } from '../components/site/PageHero'
import { LeadForm } from '../components/site/LeadForm'
import { CourseCard, type CourseSummary } from '../components/site/CourseCard'
import { LuArrowLeft, LuArrowRight, LuBookOpen, LuCheck, LuCircleCheck, LuClock, LuFileText, LuFlaskConical, LuLogIn, LuMessageCircle, LuPlay, LuSignal, LuUser, LuUserPlus, LuUsers, LuWallet, LuX } from 'react-icons/lu'
import { assetUrl } from '../lib/asset'

interface CourseDetail {
  course: {
    id: number
    slug: string
    title: string
    description: string | null
    category: string
    coverUrl: string | null
    price: number
    level: string | null
    durationText: string | null
    outcomes: string[]
    teacher: string | null
    studentCount: number
    section: { slug: string; name: string | null; icon: string | null; coverUrl?: string | null } | null
    field: { slug: string; name: string | null } | null
  }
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
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${on ? 'bg-sand-100 text-sand-700' : 'bg-ink-100/5 text-ink-500'}`}>
      {on && <LuCheck className="size-3" aria-hidden="true" />}
      {label}
    </span>
  )
}

/** Ariza oynasi (pullik kurslar uchun) */
function ApplyDialog({ courseId, title, name, onClose }: { courseId: number; title: string; name: string; onClose: () => void }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="m-auto w-[min(92vw,460px)] rounded-3xl bg-ink-900 p-0 text-ink-100 shadow-2xl backdrop:bg-ink-100/40 backdrop:backdrop-blur-sm"
    >
      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="inline-block rounded-full bg-rose-100 px-3 py-1 text-xs font-bold tracking-wide text-rose-700 uppercase">{t('lead.title')}</p>
            <h2 className="mt-1 text-xl font-extrabold">{title}</h2>
          </div>
          <button type="button" onClick={() => ref.current?.close()} className="grid size-9 shrink-0 place-items-center rounded-full bg-ink-800 text-ink-300 hover:text-ink-100" aria-label={t('lead.close')}>
            <LuX className="size-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-3 text-sm text-ink-300">{t('course.paidHint')}</p>
        <div className="mt-6">
          <LeadForm courseId={courseId} defaultName={name} />
        </div>
      </div>
    </dialog>
  )
}

export function CoursePage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const location = useLocation()
  const { data, error, reload } = useApi<CourseDetail>(`/courses/${slug}?lang=${i18n.language}`)
  const { data: all } = useApi<{ data: CourseSummary[] }>(`/courses?lang=${i18n.language}`)
  const [busy, setBusy] = useState(false)
  const [applying, setApplying] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  if (error)
    return (
      <section className="mx-auto max-w-3xl px-5 py-24 text-center">
        <p className="text-ink-300">{t('courses.notFound')}</p>
        <Link to="/kurslar" className="mt-6 inline-block font-semibold text-brand-600">
          <LuArrowLeft className="inline-block size-4 align-[-0.2em]" aria-hidden="true" /> {t('home.allCourses')}
        </Link>
      </section>
    )
  if (!data) return <div className="mx-auto mt-14 h-72 max-w-7xl animate-pulse rounded-3xl bg-ink-800" />

  const { course, labs, enrolled } = data
  const DirIcon = pickIcon(course.section?.slug, course.section?.icon)
  const paid = course.price > 0
  const canSelfEnroll = !paid || (user && user.role !== 'student')
  const related = (all?.data ?? []).filter((c) => c.id !== course.id && !!course.section && c.section?.slug === course.section.slug).slice(0, 3)
  const firstOpen = labs.find((l) => !l.progress.test) ?? labs[0]

  const enroll = async () => {
    setBusy(true)
    setErr(null)
    try {
      await apiPost(`/courses/${course.id}/enroll`)
      reload()
    } catch (x) {
      if (x instanceof ApiError && x.status === 402) setApplying(true)
      else setErr(t('errors.unknown'))
    } finally {
      setBusy(false)
    }
  }

  const features = [
    { icon: LuWallet, label: t('course.price'), value: paid ? formatPrice(course.price) : t('course.free') },
    course.durationText && { icon: LuClock, label: t('course.duration'), value: course.durationText },
    course.level && { icon: LuSignal, label: t('course.level'), value: t(`course.levels.${course.level}`) },
    { icon: LuFlaskConical, label: t('course.labs'), value: String(labs.length) },
    { icon: LuUsers, label: t('course.students'), value: String(course.studentCount) },
    course.teacher && { icon: LuUser, label: t('course.teacher'), value: course.teacher },
  ].filter(Boolean) as { icon: IconType; label: string; value: string }[]

  const cta = !user ? (
    <>
      <Link
        to="/kirish"
        state={{ from: location.pathname }}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-500 py-3 text-sm font-bold text-white shadow-md shadow-brand-500/25 hover:bg-brand-600"
      >
        <LuLogIn className="size-4" aria-hidden="true" /> {t('course.loginFirst')}
      </Link>
      <p className="mt-3 text-center text-xs text-ink-500">{t('course.loginHint')}</p>
    </>
  ) : enrolled ? (
    <>
      <p className="mb-3 flex items-center justify-center gap-1.5 rounded-full bg-sand-100 py-2 text-sm font-semibold text-sand-700">
        <LuCircleCheck className="size-4" aria-hidden="true" /> {t('course.enrolled')}
      </p>
      {firstOpen && (
        <Link to={`/lab/${firstOpen.id}`} className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-500 py-3 text-sm font-bold text-white hover:bg-brand-600">
          <LuPlay className="size-4" aria-hidden="true" /> {t('course.continue')}
        </Link>
      )}
    </>
  ) : canSelfEnroll ? (
    <button type="button" disabled={busy} onClick={enroll} className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-500 py-3 text-sm font-bold text-white shadow-md shadow-brand-500/25 hover:bg-brand-600 disabled:opacity-60">
      <LuUserPlus className="size-4" aria-hidden="true" /> {t('course.join')}
    </button>
  ) : (
    <>
      <button type="button" onClick={() => setApplying(true)} className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-500 py-3 text-sm font-bold text-white shadow-md shadow-brand-500/25 hover:bg-brand-600">
        <LuFileText className="size-4" aria-hidden="true" /> {t('course.apply')}
      </button>
      <p className="mt-3 text-center text-xs text-ink-500">{t('course.paidHint')}</p>
    </>
  )

  return (
    <>
      <PageHero
        image={course.section?.coverUrl || course.coverUrl}
        title={course.title}
        crumbs={[
          ...(course.field && course.section
            ? [
                { to: fieldHref(course.field.slug), label: course.field.name ?? '' },
                { to: sectionHref(course.field.slug, course.section.slug), label: course.section.name ?? '' },
              ]
            : [{ to: '/kurslar', label: t('courses.title') }]),
        ]}
      />
      <section className="mx-auto grid max-w-7xl items-start gap-8 px-5 py-12 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-10">
          <div className={`relative grid aspect-[16/7] place-items-center overflow-hidden rounded-3xl bg-lavender-100`}>
            {course.coverUrl ? (
              <img src={assetUrl(course.coverUrl)} alt="" className="absolute inset-0 size-full object-cover" />
            ) : (
              <DirIcon className="size-20 text-brand-600/80" aria-hidden="true" />
            )}
          </div>

          <div>
            <h2 className="text-2xl font-extrabold text-ink-100">{t('course.about')}</h2>
            <p className="mt-4 leading-relaxed whitespace-pre-line text-ink-300">{course.description ?? '—'}</p>
          </div>

          {course.outcomes.length > 0 && (
            <div className="rounded-3xl border border-ink-100/10 bg-lavender-100 p-6 sm:p-8">
              <h2 className="text-2xl font-extrabold text-ink-100">{t('course.outcomes')}</h2>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {course.outcomes.map((o, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-ink-100">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-brand-500 text-white" aria-hidden="true">
                      <LuCheck className="size-3" />
                    </span>
                    {o}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h2 className="text-2xl font-extrabold text-ink-100">{t('course.program')}</h2>
            {labs.length === 0 ? (
              <p className="mt-4 text-ink-300">{t('course.noLabs')}</p>
            ) : (
              <ol className="mt-5 space-y-3">
                {labs.map((l, i) => (
                  <li key={l.id} className="flex flex-col gap-3 rounded-2xl border border-ink-100/10 bg-ink-900 p-5 sm:flex-row sm:items-center">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lavender-100 font-bold text-brand-600">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-ink-100">{l.title}</h3>
                      {l.summary && <p className="mt-1 text-sm text-ink-300">{l.summary}</p>}
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {l.hasVideo && <Check on={enrolled && l.progress.video} label={t('lab.tabs.video')} />}
                        {l.hasSlides && <Check on={enrolled && l.progress.slides} label={t('lab.tabs.slides')} />}
                        {l.questionCount > 0 && (
                          <Check on={enrolled && l.progress.test} label={`${t('lab.tabs.test')}${enrolled && l.progress.bestScore !== null ? ` ${l.progress.bestScore}%` : ''}`} />
                        )}
                      </div>
                    </div>
                    {enrolled && (
                      <Link to={`/lab/${l.id}`} className="rounded-full border border-ink-100/20 px-4 py-2 text-center text-sm font-semibold text-ink-100 hover:border-brand-400">
                        {t('courses.open')}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          <div className="overflow-hidden rounded-3xl border border-ink-100/10 bg-ink-900 shadow-xl shadow-brand-500/5">
            <div className="bg-lavender-100 px-6 py-4">
              <p className="text-xs font-bold tracking-wide text-ink-500 uppercase">{t('course.features')}</p>
              <p className="mt-1 text-2xl font-extrabold text-ink-100">{paid ? formatPrice(course.price) : t('course.free')}</p>
            </div>
            <dl className="divide-y divide-ink-100/5 px-6">
              {features.map((f) => (
                <div key={f.label} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <dt className="flex items-center gap-2 text-ink-300">
                    <f.icon className="size-4 text-brand-600" aria-hidden="true" />
                    {f.label}
                  </dt>
                  <dd className="text-right font-semibold text-ink-100">{f.value}</dd>
                </div>
              ))}
            </dl>
            <div className="p-6 pt-3">
              {cta}
              {err && <p className="mt-3 text-center text-sm text-red-600">{err}</p>}
            </div>
          </div>

          <Link to="/boglanish" className="flex items-center gap-3 rounded-3xl border border-ink-100/10 bg-lavender-100 p-5 text-sm font-semibold text-ink-100 hover:border-brand-400">
            <span className="grid size-10 place-items-center rounded-2xl bg-ink-900 text-brand-600" aria-hidden="true">
              <LuMessageCircle className="size-5" />
            </span>
            <span className="flex-1">{t('course.contactUs')}</span>
            <LuArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </aside>
      </section>

      {related.length > 0 && (
        <section className="mx-auto max-w-7xl px-5">
          <h2 className="text-2xl font-extrabold text-ink-100">{t('course.related')}</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((c) => (
              <CourseCard key={c.id} c={c} />
            ))}
          </div>
        </section>
      )}

      {applying && user && <ApplyDialog courseId={course.id} title={course.title} name={user.firstName} onClose={() => setApplying(false)} />}
    </>
  )
}
