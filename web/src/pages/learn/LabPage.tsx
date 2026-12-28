import { Suspense, useEffect, useRef, useState, type ComponentProps, type ComponentType, type KeyboardEvent, type ReactNode } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError, apiPost } from '../../lib/api'
import { openChat } from '../../lib/chatBus'
import { useApi } from '../../lib/useApi'
import { lazyPage } from '../../lib/lazyPage'
import { usePageTitle } from '../../components/layout/Seo'
import type { Cue } from '../../lib/transcript'
import type { Practice, PracticeResult } from '../../../../shared/practice'
import type { PracticeOutcome, PracticeRunner as Runner } from '../../components/practice/PracticeRunner'
import { VideoWithTranscript } from '../../components/learn/VideoWithTranscript'
import { CourseOutline, PART_PARAM, type CourseDetail } from '../../components/learn/CourseOutline'
import { LabSteps, TAB_ICONS, type LabTab as Tab } from '../../components/learn/LabSteps'
import { XpToast, type XpInfo } from '../../components/learn/XpToast'
import { Breadcrumbs, type Crumb } from '../../components/layout/PageHeader'
import { Icon } from '../../components/icons/Icon'
import { Button, ButtonAnchor, ButtonLink, Container, EmptyState, Skeleton, cx } from '../../components/ui'

// Mashq faqat mashqli darsda kerak: alohida yuklanadi
const PracticeRunner = lazyPage(() => import('../../components/practice/PracticeRunner'), 'PracticeRunner') as unknown as ComponentType<ComponentProps<typeof Runner>>

interface LabData {
  lab: {
    id: number
    title: string
    summary: string | null
    youtubeId: string | null
    transcript: Cue[]
    presentationUrl: string | null
    simulationUrl: string | null
    passPercent: number
    course: { slug: string; title: string } | null
    subject: { slug: string; name: string } | null
    /** Kursdagi keyingi dars */
    next?: { id: number; title: string } | null
  }
  /** Savollar va variantlar aralashtirilgan holda keladi; optionIds: ko'rsatilgan variantlarning asl indekslari */
  questions: { id: number; prompt: string; options: string[]; optionIds: number[] }[]
  /** Test tarkibi belgisi: javob bilan birga yuboriladi (savollar shu orada tahrirlansa test qayta yuklanadi) */
  testRev?: string
  /** Mashq mazmuni va uning belgisi (natija bilan birga qaytariladi) */
  practice: Practice | null
  practiceRev: string | null
  progress: { video: boolean; slides: boolean; sim?: boolean; test: boolean; bestScore: number | null; attempts: number; retryAt: string | null; practice: boolean; practiceBest: number | null }
  /** Muallif yoki admin hali o'quvchilarga ko'rinmaydigan darsni sinab ko'ryapti: natija va XP saqlanmaydi */
  trial?: boolean
}

interface TestResult {
  correct: number
  total: number
  percent: number
  passed: boolean
  gained: number
  /** Faqat test topshirilgach keladi: yiqilganda qaysi savol xato ekani ko'rsatilmaydi */
  review: { id: number; ok: boolean; correct: number; explanation: string | null }[] | null
  /** Yiqilgandan keyin shu vaqtgacha qayta topshirib bo'lmaydi */
  retryAt: string | null
  xp: XpInfo
}

/**
 * Tashqi material (taqdimot, simulyatsiya) uchun iframe cheklovi: sahifa saytning yuqori oynasini boshqa manzilga
 * o'tkaza olmaydi va sayt nomidan oyna ochmaydi. Material shu saytning o'zida joylashgan bo'lsa, unga sayt cookie
 * va xotirasi berilmaydi (allow-same-origin qo'yilmaydi).
 */
function frameSandbox(url: string) {
  let sameSite = false
  try {
    sameSite = new URL(url, window.location.href).origin === window.location.origin
  } catch {
    sameSite = true
  }
  return `allow-scripts allow-forms allow-popups allow-presentation${sameSite ? '' : ' allow-same-origin'}`
}

/** Google Slides "pub"/"edit" havolasini embed ko'rinishiga keltiradi */
function embedUrl(url: string) {
  const m = /docs\.google\.com\/presentation\/d\/([^/]+)/.exec(url)
  if (m && !url.includes('/embed')) return `https://docs.google.com/presentation/d/${m[1]}/embed?start=false&loop=false`
  return url
}

const CHIP_TONES = {
  brand: 'bg-brand-50 text-brand-700',
  amber: 'bg-sand-300/45 text-sand-700',
  neutral: 'bg-ink-800 text-ink-300',
} as const

/** Test haqidagi kichik ma'lumot yorlig'i */
function Chip({ tone, children }: { tone: keyof typeof CHIP_TONES; children: ReactNode }) {
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold', CHIP_TONES[tone])}>{children}</span>
}

const tabId = (k: Tab) => `lab-tab-${k}`
const panelId = (k: Tab) => `lab-panel-${k}`

/**
 * Dars sahifasi: chapda kurs yon paneli (darslar almashganda joyida qoladi), o'ngda darsning o'zi.
 * Har dars o'z holati bilan ochiladi: "Keyingi dars" yoki bildirishnomadan boshqa darsga o'tilganda oldingi darsning
 * tanlangan bo'limi, javoblari va test natijasi yangisiga o'tib qolmaydi.
 */
export function LabPage() {
  const { id } = useParams()
  const { i18n } = useTranslation()
  const [slug, setSlug] = useState<string | null>(null)
  const { data, reload } = useApi<CourseDetail>(slug ? `/courses/${slug}?lang=${i18n.language}` : null)
  const course = slug && data?.course.slug === slug ? data : null
  useEffect(() => {
    // Jingalak qavs shart: yangi brauzerlarda scrollTo Promise qaytaradi, React uni tozalash funksiyasi deb chaqirib qulaydi
    window.scrollTo(0, 0)
  }, [id])
  return (
    <Container className="space-y-5 py-6 lg:flex lg:items-start lg:gap-8 lg:space-y-0 lg:py-8">
      {slug && (course ? <CourseOutline data={course} currentId={Number(id)} signedIn /> : <Skeleton className="h-20 rounded-3xl lg:h-96 lg:w-[300px] lg:shrink-0" />)}
      <div key="lesson" className="min-w-0 flex-1">
        <LabView key={id} course={course} onCourse={setSlug} onProgress={reload} />
      </div>
    </Container>
  )
}

interface LabViewProps {
  /** Kurs tarkibi (yon panel bilan bir xil ma'lumot): oldingi va keyingi dars, ularning qulfi */
  course: CourseDetail | null
  /** Dars qaysi kursga tegishli ekani ma'lum bo'lganda chaqiriladi (kurssiz darsda null) */
  onCourse: (slug: string | null) => void
  /** Bosqich, mashq yoki test natijasi saqlandi: yon panel yangilanadi */
  onProgress: () => void
}

function LabView({ course, onCourse, onProgress }: LabViewProps) {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const { t, i18n } = useTranslation()
  const { data, error, setData, reload } = useApi<LabData>(`/labs/${id}?lang=${i18n.language}&shuffle=1`)
  usePageTitle(data?.lab.title)
  const setTab = (k: Tab) => setParams({ [PART_PARAM]: k }, { replace: true })
  const slug = data ? (data.lab.course?.slug ?? null) : error instanceof ApiError && typeof error.data.courseSlug === 'string' ? error.data.courseSlug : undefined
  useEffect(() => {
    if (slug !== undefined) onCourse(slug)
  }, [slug, onCourse])
  const [answers, setAnswers] = useState<Record<number, number>>({})
  const [result, setResult] = useState<TestResult | null>(null)
  const [toast, setToast] = useState<{ gained: number; xp: XpInfo } | null>(null)
  const [busy, setBusy] = useState(false)
  const [testErr, setTestErr] = useState<string | null>(null)
  const [actionErr, setActionErr] = useState<string | null>(null)
  // Bosqich hali yakunlanmaydi (ko'rish vaqti yetmagan): xabar ko'rsatiladi va vaqt o'tgach o'zi qayta urinadi
  const [actionInfo, setActionInfo] = useState<string | null>(null)
  const retryTimer = useRef<number | null>(null)
  useEffect(() => () => {
    if (retryTimer.current) window.clearTimeout(retryTimer.current)
  }, [id])
  // Keyingi urinishgacha kutish: server aytgan vaqt, ekranda soniyama-soniya sanaladi
  const [retryAt, setRetryAt] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const waitUntil = retryAt ?? data?.progress.retryAt ?? null
  useEffect(() => {
    if (!waitUntil) return
    const end = Date.parse(waitUntil)
    setNow(Date.now())
    const timer = window.setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= end) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [waitUntil])
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({})

  if (error instanceof ApiError && error.code === 'lesson_locked') {
    // Navbati kelmagan dars: qaysi darsdan o'tish kerakligi aytiladi va o'sha darsga olib boradi
    const need = error.data.need as { id: number; title: string } | undefined
    return (
      <EmptyState
        icon="lock"
        title={t('learnUi.outline.lockedTitle')}
        text={t('learnUi.outline.lockedText', { name: need?.title ?? '' })}
        action={
          need && (
            <ButtonLink to={`/lab/${need.id}`}>
              {t('learnUi.outline.goNeeded')}
              <Icon name="arrowRight" className="size-4" />
            </ButtonLink>
          )
        }
      />
    )
  }
  if (error instanceof ApiError && error.code === 'payment_required') {
    // Pullik kursning yopiq darsi: operatorga shu kurs bo'yicha yozish taklif qilinadi
    const courseId = Number(error.data.courseId) || undefined
    return (
      <>
        <EmptyState
          icon="lock"
          title={t('lab.paidTitle')}
          text={t('lab.paidText')}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => openChat({ courseId })}>
                <Icon name="chat" className="size-4" />
                {t('lab.paidAction')}
              </Button>
              <ButtonLink to="/kurslar" variant="soft">
                {t('learnUi.lab.backToCourses')}
              </ButtonLink>
            </div>
          }
        />
      </>
    )
  }
  if (error)
    return (
      <>
        <EmptyState
          icon="flask"
          title={t('lab.notFound')}
          text={t('learnUi.lab.notFoundText')}
          action={
            <ButtonLink to="/kurslar" variant="soft">
              {t('learnUi.lab.backToCourses')}
            </ButtonLink>
          }
        />
      </>
    )
  if (!data)
    return (
      <div aria-busy="true">
        <Skeleton className="h-5 w-64" />
        <Skeleton className="mt-6 h-10 w-2/3" />
        <Skeleton className="mt-8 aspect-video w-full rounded-3xl" />
      </div>
    )

  const { lab, questions, progress, practice } = data
  const tabs: Tab[] = [
    ...(lab.youtubeId ? (['video'] as const) : []),
    ...(lab.presentationUrl ? (['slides'] as const) : []),
    ...(practice ? (['practice'] as const) : []),
    ...(questions.length ? (['test'] as const) : []),
    ...(lab.simulationUrl ? (['sim'] as const) : []),
  ]
  const wanted = params.get(PART_PARAM)
  const current = tabs.find((k) => k === wanted) ?? tabs[0] ?? 'test'
  const done: Record<Tab, boolean> = { video: progress.video, slides: progress.slides, practice: progress.practice, test: progress.test, sim: !!progress.sim }
  const idx = tabs.indexOf(current)
  // Oldingi va keyingi dars kurs tartibida; keyingisi yopiq bo'lsa tugma o'rniga sababi ko'rsatiladi
  const at = course ? course.labs.findIndex((l) => l.id === lab.id) : -1
  const prevLab = at > 0 ? course?.labs[at - 1] : undefined
  const nextLab = at >= 0 ? course?.labs[at + 1] : undefined
  const nextOpen = !!nextLab && !nextLab.waiting && !nextLab.locked
  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length
  const waitSec = !progress.test && waitUntil ? Math.max(0, Math.ceil((Date.parse(waitUntil) - now) / 1000)) : 0
  const waitLabel = `${Math.floor(waitSec / 60)}:${String(waitSec % 60).padStart(2, '0')}`
  const reviewOf = (qid: number) => result?.review?.find((r) => r.id === qid)

  const crumbs: Crumb[] = lab.course
    ? [{ label: t('nav.courses'), to: '/kurslar' }, { label: lab.course.title, to: `/kurslar/${lab.course.slug}` }, { label: lab.title }]
    : lab.subject
      ? [{ label: t('nav.attestation'), to: '/attestatsiya' }, { label: lab.subject.name, to: `/attestatsiya/${lab.subject.slug}` }, { label: lab.title }]
      : [{ label: lab.title }]

  const showToast = (gained: number, xp: XpInfo) => {
    if (gained <= 0) return
    setToast({ gained, xp })
    window.setTimeout(() => setToast(null), 4000)
  }

  const complete = async (part: 'video' | 'slides' | 'sim') => {
    try {
      const r = await apiPost<{ gained: number; xp: XpInfo }>(`/labs/${lab.id}/complete`, { part })
      setData((d) => (d ? { ...d, progress: { ...d.progress, [part]: true } } : d))
      onProgress()
      setActionErr(null)
      setActionInfo(null)
      showToast(r.gained, r.xp)
    } catch (e) {
      // Server ko'rish vaqtini tekshiradi: vaqt yetmagan bo'lsa kutib, o'zi qayta yuboradi
      if (e instanceof ApiError && e.code === 'too_early') {
        const wait = Math.min(120, Math.max(1, Number(e.data.waitSec) || 1))
        setActionErr(null)
        setActionInfo(t('lab.tooEarly', { count: wait }))
        if (retryTimer.current) window.clearTimeout(retryTimer.current)
        retryTimer.current = window.setTimeout(() => void complete(part), wait * 1000 + 300)
        return
      }
      setActionInfo(null)
      // Sessiya tugagan bo'lsa (401) sahifa kirishga o'tkazadi; boshqa xatoda tugma jim qolmaydi
      if (!(e instanceof ApiError && e.status === 401)) setActionErr(t('lab.saveFailed'))
    }
  }

  /** Mashq natijasi: XP ham, xato ham mashq blokining o'zida ko'rsatiladi (suzuvchi oyna telefonda natija tugmalarini yopardi) */
  const submitPractice = async (body: PracticeResult): Promise<PracticeOutcome> => {
    const r = await apiPost<PracticeOutcome>(`/labs/${lab.id}/practice`, body)
    setActionErr(null)
    setData((d) => (d ? { ...d, progress: { ...d.progress, practice: d.progress.practice || r.passed, practiceBest: Math.max(d.progress.practiceBest ?? 0, r.accuracy) } } : d))
    onProgress()
    return r
  }

  const submitTest = async () => {
    setBusy(true)
    setTestErr(null)
    try {
      // Javob savol id si va variantning asl indeksi bilan yuboriladi: aralashtirilgan tartib bahoga ta'sir qilmaydi
      const r = await apiPost<TestResult>(`/labs/${lab.id}/test`, { answers, rev: data.testRev })
      setResult(r)
      setRetryAt(r.retryAt)
      onProgress()
      if (r.passed) setData((d) => (d ? { ...d, progress: { ...d.progress, test: true, bestScore: Math.max(d.progress.bestScore ?? 0, r.percent) } } : d))
      showToast(r.gained, r.xp)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'test_cooldown' && typeof e.data.retryAt === 'string') setRetryAt(e.data.retryAt)
      else if (e instanceof ApiError && e.code === 'test_changed') {
        // Muallif savollarni shu orada tahrirlagan: eski javoblar baholanmaydi, test yangidan yuklanadi
        setAnswers({})
        setResult(null)
        setTestErr(t('lab.testChanged'))
        reload()
      } else setTestErr(t(e instanceof ApiError && e.status === 401 ? 'lab.sessionExpired' : 'lab.submitFailed'))
    } finally {
      setBusy(false)
    }
  }

  /** Tablar: chap/o'ng strelka, Home/End bilan o'tish (roving tabindex, avtomatik faollashtirish) */
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const n = tabs.length
    let next = -1
    if (e.key === 'ArrowRight') next = (i + 1) % n
    else if (e.key === 'ArrowLeft') next = (i - 1 + n) % n
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = n - 1
    if (next < 0) return
    e.preventDefault()
    setTab(tabs[next])
    tabRefs.current[tabs[next]]?.focus()
  }

  const goStep = (k: Tab) => {
    setTab(k)
    tabRefs.current[k]?.focus()
  }

  return (
    <>
      <Breadcrumbs items={crumbs} />
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink-100 sm:text-3xl">{lab.title}</h1>
      {lab.summary && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-300 sm:text-base">{lab.summary}</p>}

      <div className="mt-6">
        {data.trial && (
          <div role="note" className="mb-6 flex items-start gap-3 rounded-2xl border border-sand-500/40 bg-sand-300/30 px-4 py-3 text-sm text-ink-100">
            <Icon name="flask" className="mt-0.5 size-5 shrink-0 text-sand-700" />
            <p>
              <span className="font-bold">{t('learnUi.lab.trialTitle')}.</span> {t('learnUi.lab.trialText')}
            </p>
          </div>
        )}
        <div className={cx(!lab.course && 'lg:flex lg:flex-row-reverse lg:items-start lg:gap-8')}>
          <div className="min-w-0 flex-1">
            {tabs.length > 0 && (
              <div role="tablist" aria-label={t('learnUi.lab.tabsLabel')} className="flex gap-1 overflow-x-auto rounded-2xl border border-ink-100/8 bg-ink-900 p-1.5 shadow-card">
                {tabs.map((k, i) => {
                  const selected = current === k
                  return (
                    <button
                      key={k}
                      ref={(el) => {
                        tabRefs.current[k] = el
                      }}
                      id={tabId(k)}
                      role="tab"
                      type="button"
                      aria-selected={selected}
                      aria-controls={panelId(k)}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setTab(k)}
                      onKeyDown={(e) => onTabKey(e, i)}
                      className={cx(
                        'flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition',
                        selected ? 'bg-brand-500 text-white shadow-md shadow-brand-500/25' : 'text-ink-300 hover:bg-ink-800 hover:text-ink-100',
                      )}
                    >
                      <span
                        className={cx(
                          'grid size-5 place-items-center rounded-full text-[10px] font-bold',
                          done[k] ? (selected ? 'bg-white text-emerald-700' : 'bg-emerald-500/15 text-emerald-700') : selected ? 'bg-white/20' : 'bg-ink-800',
                        )}
                      >
                        {done[k] ? <Icon name="check" className="size-3" strokeWidth={3} /> : i + 1}
                      </span>
                      <Icon name={TAB_ICONS[k]} className="size-4" />
                      {t(`lab.tabs.${k}`)}
                    </button>
                  )
                })}
              </div>
            )}

            <div
              className="mt-6 focus:outline-none"
              role={tabs.length > 0 ? 'tabpanel' : undefined}
              id={tabs.length > 0 ? panelId(current) : undefined}
              aria-labelledby={tabs.length > 0 ? tabId(current) : undefined}
            >
              {actionErr && (
                <p role="alert" className="mb-4 rounded-2xl border border-red-500/25 bg-red-500/5 px-4 py-3 text-sm text-red-700">
                  {actionErr}
                </p>
              )}
              {actionInfo && !actionErr && (
                <p role="status" className="mb-4 flex items-center gap-2.5 rounded-2xl border border-ink-100/10 bg-ink-900 px-4 py-3 text-sm text-ink-300">
                  <Icon name="clock" className="size-4 shrink-0 text-brand-600" />
                  {actionInfo}
                </p>
              )}
              {current === 'video' && lab.youtubeId && (
                <VideoWithTranscript videoId={lab.youtubeId} cues={lab.transcript} onWatched={() => !progress.video && complete('video')} />
              )}

              {current === 'slides' && lab.presentationUrl && (
                <div className="space-y-4">
                  <div className="overflow-hidden rounded-3xl border border-ink-100/8 bg-white shadow-card">
                    <iframe src={embedUrl(lab.presentationUrl)} title={t('lab.tabs.slides')} sandbox={frameSandbox(lab.presentationUrl)} referrerPolicy="strict-origin-when-cross-origin" className="aspect-[16/10] w-full" allowFullScreen />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {progress.slides ? (
                      <span className="inline-flex h-10 items-center gap-2 rounded-full bg-emerald-500/12 px-5 text-sm font-semibold text-emerald-800">
                        <Icon name="checkCircle" className="size-4" />
                        {t('lab.slidesDoneShort')}
                      </span>
                    ) : (
                      <Button onClick={() => complete('slides')}>
                        <Icon name="check" className="size-4" />
                        {t('lab.slidesDone')}
                      </Button>
                    )}
                    <ButtonAnchor href={lab.presentationUrl} target="_blank" rel="noreferrer" variant="ghost">
                      {t('lab.openExternal')}
                      <Icon name="external" className="size-4" />
                    </ButtonAnchor>
                  </div>
                </div>
              )}

              {/* Boshqa bo'limga o'tib qaytganda mashq boshidan boshlanib ketmasin: ko'rinmaydi, lekin holati saqlanadi */}
              {practice && data.practiceRev && (
                <div hidden={current !== 'practice'}>
                  <Suspense fallback={<Skeleton className="h-72 rounded-3xl" />}>
                    <PracticeRunner
                      key={`${lab.id}-${data.practiceRev}`}
                      practice={practice}
                      rev={data.practiceRev}
                      passPercent={lab.passPercent}
                      best={progress.practiceBest}
                      onSubmit={submitPractice}
                      onStale={() => {
                        setActionErr(t('practice.changed'))
                        reload()
                      }}
                      next={nextLab && nextOpen ? { to: `/lab/${nextLab.id}`, title: nextLab.title } : null}
                    />
                  </Suspense>
                </div>
              )}

              {current === 'test' &&
                (questions.length === 0 ? (
                  <EmptyState icon="test" title={t('lab.noQuestions')} />
                ) : (
                  <div className="space-y-5">
                    <div className="flex flex-wrap gap-2">
                      <Chip tone="brand">
                        <Icon name="list" className="size-3.5" />
                        {t('learnUi.lab.questions')}: {questions.length}
                      </Chip>
                      <Chip tone="amber">
                        <Icon name="target" className="size-3.5" />
                        {t('learnUi.lab.passMark')}: {lab.passPercent}%
                      </Chip>
                      <Chip tone="neutral">
                        <Icon name="checkCircle" className="size-3.5" />
                        {t('learnUi.lab.answered', { n: answeredCount, total: questions.length })}
                      </Chip>
                    </div>

                    {questions.map((q, qi) => {
                      const rv = reviewOf(q.id)
                      return (
                        <fieldset
                          key={q.id}
                          className={cx(
                            'rounded-3xl border bg-ink-900 p-5 shadow-card sm:p-6',
                            rv ? (rv.ok ? 'border-emerald-500/40' : 'border-red-500/40') : 'border-ink-100/8',
                          )}
                        >
                          <legend className="sr-only">{t('lab.question', { n: qi + 1 })}</legend>
                          <div className="flex items-start gap-3">
                            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-brand-50 text-sm font-bold text-brand-700" aria-hidden="true">
                              {qi + 1}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold tracking-wide text-ink-500 uppercase" aria-hidden="true">
                                {t('lab.question', { n: qi + 1 })}
                              </p>
                              <p className="mt-1 font-semibold text-ink-100">{q.prompt}</p>
                            </div>
                          </div>
                          <div className="mt-4 space-y-2">
                            {q.options.map((o, oi) => {
                              const isCorrect = rv?.correct === q.optionIds[oi]
                              const picked = answers[q.id] === q.optionIds[oi]
                              return (
                                <label
                                  key={oi}
                                  className={cx(
                                    'flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm text-ink-100 transition',
                                    isCorrect
                                      ? 'border-emerald-500/60 bg-emerald-500/10'
                                      : picked
                                        ? 'border-brand-400 bg-brand-50'
                                        : 'border-ink-100/10 hover:border-brand-300 hover:bg-ink-950',
                                  )}
                                >
                                  <input
                                    type="radio"
                                    name={`q${q.id}`}
                                    checked={picked}
                                    disabled={!!result?.passed}
                                    onChange={() => {
                                      setAnswers({ ...answers, [q.id]: q.optionIds[oi] })
                                      if (result && !result.passed) setResult(null)
                                    }}
                                    className="size-4 accent-brand-500"
                                  />
                                  <span className="flex-1">{o}</span>
                                  {isCorrect && <Icon name="checkCircle" className="size-4 text-emerald-700" />}
                                </label>
                              )
                            })}
                          </div>
                          {rv?.explanation && <p className="mt-3 rounded-2xl bg-ink-800 px-4 py-3 text-sm text-ink-300">{rv.explanation}</p>}
                        </fieldset>
                      )
                    })}

                    {result && (
                      <div
                        role="status"
                        className={cx(
                          'flex items-start gap-4 rounded-3xl border p-5',
                          result.passed ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800' : 'border-red-500/25 bg-red-500/5 text-red-700',
                        )}
                      >
                        <span className={cx('grid size-11 shrink-0 place-items-center rounded-2xl', result.passed ? 'bg-emerald-500/15' : 'bg-red-500/10')}>
                          <Icon name={result.passed ? 'award' : 'target'} className="size-6" />
                        </span>
                        <div>
                          <p className="font-bold">{t('lab.result', { correct: result.correct, total: result.total, percent: result.percent })}</p>
                          <p className="mt-1 text-sm">{result.passed ? t('lab.passed') : t('lab.failed', { pass: lab.passPercent })}</p>
                        </div>
                      </div>
                    )}
                    {testErr && (
                      <p role="alert" className="rounded-2xl border border-red-500/25 bg-red-500/5 px-4 py-3 text-sm text-red-700">
                        {testErr}
                      </p>
                    )}
                    {!progress.test && !result?.passed && waitSec > 0 && (
                      <p role="status" className="flex items-center gap-2.5 rounded-2xl border border-ink-100/10 bg-ink-900 px-4 py-3 text-sm text-ink-300">
                        <Icon name="clock" className="size-4 shrink-0 text-brand-600" />
                        {t('lab.cooldown', { time: waitLabel })}
                      </p>
                    )}
                    {!result?.passed && (
                      <Button
                        size="lg"
                        disabled={busy || waitSec > 0 || answeredCount < questions.length}
                        onClick={submitTest}
                        title={answeredCount < questions.length ? t('lab.answerAll') : undefined}
                      >
                        {t('lab.submit')}
                        <Icon name="arrowRight" className="size-4" />
                      </Button>
                    )}
                  </div>
                ))}

              {current === 'sim' && lab.simulationUrl && (
                <div className="space-y-4">
                  <div className="overflow-hidden rounded-3xl border border-ink-100/8 bg-white shadow-card">
                    <iframe src={lab.simulationUrl} title={t('lab.tabs.sim')} sandbox={frameSandbox(lab.simulationUrl)} referrerPolicy="strict-origin-when-cross-origin" className="aspect-video w-full" />
                  </div>
                  {progress.sim ? (
                    <span className="inline-flex h-10 items-center gap-2 rounded-full bg-emerald-500/12 px-5 text-sm font-semibold text-emerald-800">
                      <Icon name="checkCircle" className="size-4" />
                      {t('lab.simDoneShort')}
                    </span>
                  ) : (
                    <Button onClick={() => complete('sim')}>
                      <Icon name="check" className="size-4" />
                      {t('lab.simDone')}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {(tabs.length > 1 || prevLab || nextLab) && (
              <nav aria-label={t('learnUi.lab.stepsTitle')} className="mt-8 flex items-center justify-between gap-3 border-t border-ink-100/8 pt-6">
                {idx > 0 ? (
                  <Button variant="outline" onClick={() => goStep(tabs[idx - 1])}>
                    <Icon name="chevronLeft" className="size-4" />
                    {t('learnUi.lab.prev')}
                    <span className="hidden sm:inline">· {t(`lab.tabs.${tabs[idx - 1]}`)}</span>
                  </Button>
                ) : prevLab ? (
                  <ButtonLink to={`/lab/${prevLab.id}`} variant="outline" title={prevLab.title}>
                    <Icon name="chevronLeft" className="size-4" />
                    {t('learnUi.outline.prevLesson')}
                  </ButtonLink>
                ) : (
                  <span />
                )}
                {idx < tabs.length - 1 ? (
                  <Button variant="outline" onClick={() => goStep(tabs[idx + 1])}>
                    {t('learnUi.lab.next')}
                    <span className="hidden sm:inline">· {t(`lab.tabs.${tabs[idx + 1]}`)}</span>
                    <Icon name="chevronRight" className="size-4" />
                  </Button>
                ) : nextLab && nextOpen ? (
                  <ButtonLink to={`/lab/${nextLab.id}`} title={nextLab.title}>
                    {t('learnUi.outline.nextLesson')}
                    <Icon name="chevronRight" className="size-4" />
                  </ButtonLink>
                ) : (
                  nextLab && (
                    <p className="flex max-w-[16rem] items-start gap-2 text-right text-xs leading-snug text-ink-500">
                      {nextLab.locked ? t('courses.lockedHint') : t('learnUi.outline.nextLocked')}
                      <Icon name="lock" className="size-4 shrink-0" />
                    </p>
                  )
                )}
              </nav>
            )}
          </div>

          {/* Kurssiz (attestatsiya fani) darsda yon panel o'rnida shu darsning bosqichlari turadi */}
          {!lab.course && tabs.length > 0 && (
            <aside className="mt-6 lg:sticky lg:top-20 lg:mt-0 lg:w-[300px] lg:shrink-0">
              <LabSteps tabs={tabs} current={current} done={done} onSelect={goStep} passPercent={lab.passPercent} bestScore={progress.bestScore ?? progress.practiceBest} />
            </aside>
          )}
        </div>
      </div>

      {toast && <XpToast gained={toast.gained} xp={toast.xp} />}
    </>
  )
}
