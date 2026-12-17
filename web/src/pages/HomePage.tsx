import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BannerCarousel } from '../components/BannerCarousel'
import { CategoryMarquee } from '../components/CategoryMarquee'
import { ArrowIcon } from '../components/ArrowIcon'
import { SectionTitle } from '../components/site/SectionTitle'
import { CourseCard, type CourseSummary } from '../components/site/CourseCard'
import { BlogCard, type BlogPostSummary } from '../components/site/BlogCard'
import { useBanners } from '../lib/useBanners'
import { useApi } from '../lib/useApi'
import { useAuth } from '../lib/auth'
import { fieldHref, sectionHref, useFields } from '../lib/fields'
import { pickIcon } from '../lib/icons'
import { LuArrowRight, LuBookOpen, LuCalendarDays, LuCompass, LuFlaskConical, LuGraduationCap, LuLogIn, LuPlus, LuTrophy, LuUsers } from 'react-icons/lu'

interface Stats {
  courses: number
  labs: number
  subjects: number
  users: number
}

function Hero() {
  const { t } = useTranslation()
  const banners = useBanners('hero')
  const { user } = useAuth()
  const { data: stats } = useApi<Stats>('/site/stats')
  const items = [
    { value: stats?.courses, label: t('home.statsCourses'), color: 'bg-lavender-100 text-brand-600', icon: LuBookOpen },
    { value: stats?.labs, label: t('home.statsLabs'), color: 'bg-lavender-100 text-brand-600', icon: LuFlaskConical },
    { value: stats?.subjects, label: t('home.statsSubjects'), color: 'bg-lavender-100 text-brand-600', icon: LuGraduationCap },
    { value: stats?.users, label: t('home.statsUsers'), color: 'bg-lavender-100 text-brand-600', icon: LuUsers },
  ]
  return (
    <section className="relative overflow-hidden">
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 lg:grid-cols-[1.1fr_1fr] lg:py-20">
        <div>
          <p className="inline-block rounded-full bg-rose-100 px-3 py-1 text-xs font-bold tracking-wide text-rose-700 uppercase">
            {t('hero.eyebrow')}
          </p>
          <h1 className="mt-6 text-5xl leading-[1.02] font-extrabold tracking-tight text-ink-100 sm:text-6xl xl:text-7xl">
            {t('hero.line1')}
            <br />
            {t('hero.line2')}
            <br />
            <span className="text-brand-500">{t('hero.line3')}</span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-ink-300">{t('hero.lead')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to={user ? '/panel' : '/kirish'}
              className="flex items-center gap-3 rounded-full bg-brand-500 py-2 pr-2 pl-5 text-sm font-bold tracking-wide text-white uppercase shadow-lg shadow-brand-500/25 transition hover:bg-brand-600"
            >
              {t('hero.start')}
              <span className="grid size-7 place-items-center rounded-full bg-white/20">
                <ArrowIcon />
              </span>
            </Link>
            <Link
              to="/kurslar"
              className="flex items-center gap-3 rounded-full border border-ink-100/25 bg-ink-900 py-2 pr-2 pl-5 text-sm font-bold tracking-wide text-ink-100 uppercase transition hover:border-brand-400"
            >
              {t('hero.browse')}
              <span className="grid size-7 place-items-center rounded-full bg-brand-500 text-white">
                <ArrowIcon />
              </span>
            </Link>
          </div>
        </div>
        <BannerCarousel banners={banners} className="min-h-[380px] lg:min-h-[440px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 pb-12">
        <dl className="grid grid-cols-2 gap-3 rounded-3xl border border-ink-100/10 bg-ink-900 p-4 shadow-xl shadow-brand-500/5 sm:grid-cols-4 sm:p-6">
          {items.map((s) => (
            <div key={s.label} className="flex items-center gap-3 rounded-2xl p-2">
              <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${s.color}`} aria-hidden="true">
                <s.icon className="size-5" />
              </span>
              <div>
                <dd className="text-2xl font-extrabold text-ink-100">{s.value ?? '—'}</dd>
                <dt className="text-xs text-ink-500">{s.label}</dt>
              </div>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function Fields() {
  const { t } = useTranslation()
  const fields = useFields()
  return (
    <section className="mx-auto max-w-7xl px-5 py-16">
      <SectionTitle center eyebrow={t('nav.fields')} title={t('fields.title')} lead={t('fields.lead')} />
      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {(fields ?? []).map((f) => {
          const Icon = pickIcon(f.slug, f.icon)
          return (
            <div key={f.slug} className="flex flex-col rounded-3xl border border-ink-100/10 bg-lavender-100 p-6">
              <span className="grid size-12 place-items-center rounded-2xl bg-ink-900 text-brand-600 shadow-sm" aria-hidden="true">
                <Icon className="size-6" />
              </span>
              <h3 className="mt-5 text-xl font-bold text-ink-100">{f.name}</h3>
              {f.description && <p className="mt-1 text-sm text-ink-300">{f.description}</p>}
              <ul className="mt-5 flex flex-wrap gap-2">
                {f.sections.slice(0, 6).map((s) => (
                  <li key={s.slug}>
                    <Link to={sectionHref(f.slug, s.slug)} className="inline-block rounded-full bg-ink-900 px-3 py-1 text-xs font-semibold text-ink-300 hover:text-brand-600">
                      {s.name}
                    </Link>
                  </li>
                ))}
                {f.sections.length > 6 && <li className="self-center text-xs text-ink-500">+{f.sections.length - 6}</li>}
              </ul>
              <Link to={fieldHref(f.slug)} className="group mt-auto inline-flex items-center gap-1 pt-6 text-sm font-semibold text-brand-600">
                {t('fields.open')} <LuArrowRight className="size-4 transition group-hover:translate-x-1" aria-hidden="true" />
              </Link>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function Tour() {
  const { t } = useTranslation()
  const steps = [
    { n: 1, to: '/sohalar', color: 'bg-lavender-100 text-brand-600', icon: LuCompass },
    { n: 2, to: '/kurslar', color: 'bg-lavender-100 text-brand-600', icon: LuBookOpen },
    { n: 3, to: '/kirish', color: 'bg-lavender-100 text-brand-600', icon: LuLogIn },
    { n: 4, to: '/attestatsiya', color: 'bg-lavender-100 text-brand-600', icon: LuGraduationCap },
  ]
  return (
    <section className="bg-lavender-100">
      <div className="mx-auto max-w-7xl px-5 py-16">
        <SectionTitle center title={t('home.tourTitle')} lead={t('home.tourLead')} />
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => (
            <li key={s.n}>
              <Link to={s.to} className="group flex h-full flex-col rounded-3xl border border-ink-100/10 bg-ink-900 p-6 transition hover:shadow-xl hover:shadow-brand-500/10">
                <span className="flex items-center justify-between">
                  <span className={`grid size-11 place-items-center rounded-2xl ${s.color}`} aria-hidden="true">
                    <s.icon className="size-5" />
                  </span>
                  <span className="text-3xl font-extrabold text-ink-100/10">0{s.n}</span>
                </span>
                <h3 className="mt-4 font-bold text-ink-100 group-hover:text-brand-600">{t(`home.tour${s.n}`)}</h3>
                <p className="mt-1 text-sm text-ink-300">{t(`home.tour${s.n}Desc`)}</p>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function PopularCourses() {
  const { t, i18n } = useTranslation()
  const { data } = useApi<{ data: CourseSummary[] }>(`/courses?lang=${i18n.language}`)
  const list = [...(data?.data ?? [])].sort((a, b) => b.studentCount - a.studentCount).slice(0, 6)
  if (data && list.length === 0) return null
  return (
    <section className="mx-auto max-w-7xl px-5 py-16">
      <SectionTitle
        eyebrow={t('nav.courses')}
        title={t('home.popular')}
        lead={t('home.popularLead')}
        action={
          <Link to="/kurslar" className="inline-flex items-center gap-2 rounded-full bg-brand-500 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-brand-500/25 hover:bg-brand-600">
            {t('home.allCourses')} <LuArrowRight className="size-4" aria-hidden="true" />
          </Link>
        }
      />
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {data ? list.map((c) => <CourseCard key={c.id} c={c} />) : [0, 1, 2].map((i) => <div key={i} className="h-80 animate-pulse rounded-3xl bg-ink-800" />)}
      </div>
    </section>
  )
}

function Why() {
  const { t } = useTranslation()
  const items = [
    { n: 1, icon: LuFlaskConical, tone: 'bg-lavender-100 text-brand-600' },
    { n: 2, icon: LuTrophy, tone: 'bg-lavender-100 text-brand-600' },
    { n: 3, icon: LuCalendarDays, tone: 'bg-lavender-100 text-brand-600' },
    { n: 4, icon: LuGraduationCap, tone: 'bg-lavender-100 text-brand-600' },
  ]
  return (
    <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 lg:grid-cols-2">
      <div>
        <SectionTitle eyebrow={t('brand.name')} title={t('home.whyTitle')} lead={t('home.whyLead')} />
        <Link to="/attestatsiya" className="mt-8 inline-flex items-center gap-2 rounded-full border border-ink-100/20 bg-ink-900 px-5 py-2.5 text-sm font-bold text-ink-100 hover:border-brand-400">
          <LuGraduationCap className="size-4 text-brand-600" aria-hidden="true" /> {t('nav.attestation')} <LuArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {items.map((it) => (
          <div key={it.n} className="rounded-3xl border border-ink-100/10 bg-ink-900 p-6">
            <span className={`grid size-12 place-items-center rounded-2xl ${it.tone}`} aria-hidden="true">
              <it.icon className="size-6" />
            </span>
            <h3 className="mt-4 font-bold text-ink-100">{t(`home.why${it.n}`)}</h3>
            <p className="mt-1 text-sm text-ink-300">{t(`home.why${it.n}Desc`)}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function Faq() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(0)
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-5 py-16">
      <SectionTitle center title={t('home.faqTitle')} />
      <div className="mt-10 space-y-3">
        {[1, 2, 3, 4, 5].map((n, i) => {
          const isOpen = open === i
          return (
            <div key={n} className={`rounded-2xl border bg-ink-900 transition ${isOpen ? 'border-brand-400/50 shadow-lg shadow-brand-500/5' : 'border-ink-100/10'}`}>
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? -1 : i)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-bold text-ink-100"
                >
                  {t(`home.faq${n}q`)}
                  <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm transition ${isOpen ? 'rotate-45 bg-brand-500 text-white' : 'bg-ink-800 text-ink-300'}`} aria-hidden="true">
                    <LuPlus className="size-4" />
                  </span>
                </button>
              </h3>
              {isOpen && <p className="px-5 pb-5 text-sm leading-relaxed text-ink-300">{t(`home.faq${n}a`)}</p>}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function LatestBlog() {
  const { t, i18n } = useTranslation()
  const { data } = useApi<{ data: BlogPostSummary[] }>(`/site/blog?limit=3&lang=${i18n.language}`)
  if (!data || data.data.length === 0) return null
  return (
    <section className="mx-auto max-w-7xl px-5 py-16">
      <SectionTitle
        eyebrow={t('nav.blog')}
        title={t('home.blogTitle')}
        lead={t('home.blogLead')}
        action={
          <Link to="/blog" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:underline">
            {t('home.allPosts')} <LuArrowRight className="size-4" aria-hidden="true" />
          </Link>
        }
      />
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {data.data.map((p) => (
          <BlogCard key={p.id} p={p} />
        ))}
      </div>
    </section>
  )
}

function Cta() {
  const { t } = useTranslation()
  const { user } = useAuth()
  return (
    <section className="mx-auto max-w-7xl px-5">
      <div className="relative overflow-hidden rounded-[2rem] bg-lavender-300 px-8 py-12 text-center sm:px-16">
        <h2 className="relative text-3xl font-extrabold text-ink-100 sm:text-4xl">{t('home.ctaTitle')}</h2>
        <p className="relative mx-auto mt-3 max-w-xl text-ink-300">{t('home.ctaLead')}</p>
        <Link to={user ? '/panel' : '/kirish'} className="relative mt-7 inline-flex items-center gap-2 rounded-full bg-brand-500 px-7 py-3 text-sm font-bold text-white shadow-lg hover:bg-brand-600">
          {t('home.ctaButton')} <LuArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}

export function HomePage() {
  return (
    <>
      <Hero />
      <CategoryMarquee />
      <Fields />
      <Tour />
      <PopularCourses />
      <Why />
      <LatestBlog />
      <Faq />
      <Cta />
    </>
  )
}
