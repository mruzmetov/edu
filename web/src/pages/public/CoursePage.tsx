import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useCatalog } from '../../lib/catalog'
import { CertificateCard } from '../../components/cert/CertificateCard'
import { Icon } from '../../components/icons/Icon'
import { PageHeader } from '../../components/layout/PageHeader'
import { LabStepList, labParts, type LabItem } from '../../components/public/LabStepList'
import { Button, ButtonLink, Card, Container, EmptyState, ProgressBar, Skeleton } from '../../components/ui'
import { formatSum } from '../../../../shared/money'
import { ApiError, apiPost } from '../../lib/api'
import { openChat } from '../../lib/chatBus'
import { useAuth } from '../../lib/auth'
import { loginState } from '../../lib/returnTo'
import { useApi } from '../../lib/useApi'
import { usePageTitle } from '../../components/layout/Seo'

interface CourseDetail {
  course: { id: number; slug: string; title: string; description: string | null; category: string; price: number }
  enrolled: boolean
  /** Pullik kursda: kirish ochilganmi (bepul kursda doim true) */
  access: boolean
  /** 'draft': e'lon qilinmagan (admin va muallif ko'radi); 'archived': saytdan olingan, yozilganlarga ochiq */
  state: 'published' | 'draft' | 'archived'
  labs: LabItem[]
}

export function CoursePage() {
  const { slug } = useParams()
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { data, error, reload } = useApi<CourseDetail>(`/courses/${slug}?lang=${i18n.language}`)
  usePageTitle(data?.course.title)
  const [busy, setBusy] = useState(false)
  const [enrollErr, setEnrollErr] = useState<string | null>(null)
  const cat = useCatalog()

  if (error)
    return (
      <Container className="py-20">
        <EmptyState
          icon="book"
          title={t('courses.notFound')}
          action={
            <ButtonLink to="/kurslar" variant="outline">
              {t('pub.course.back')}
            </ButtonLink>
          }
        />
      </Container>
    )
  if (!data)
    return (
      <Container className="space-y-4 py-14" aria-busy="true">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="mt-8 h-64" />
      </Container>
    )

  const { course, labs, enrolled } = data
  const price = course.price ?? 0
  const priceText = formatSum(price, i18n.language)
  // Pullik kurs, kirish hali ochilmagan: yozilish o'rniga narx tugmasi
  const mustPay = price > 0 && !data.access
  // Bepul tanishuv darsi darsdagi belgi bilan aniqlanadi (ro'yxatdagi birinchi dars bo'lishi shart emas)
  const previewLab = mustPay ? labs.find((l) => !l.locked) : undefined
  const place = cat.locate(course.category)
  const enroll = async () => {
    setBusy(true)
    setEnrollErr(null)
    try {
      await apiPost(`/courses/${course.id}/enroll`)
    } catch (e) {
      // Sessiya tugagan bo'lsa sahifa o'zi «Kirish» tugmasini ko'rsatadi; bu yerda sababi aytiladi
      setEnrollErr(t(e instanceof ApiError && e.status === 401 ? 'auth.sessionExpired' : 'courses.enrollFailed'))
    }
    setBusy(false)
    reload()
  }

  // Faqat ko'rsatish uchun hisob-kitob (ma'lumot o'zgarmaydi)
  const tr = (k: string) => t(k)
  const allParts = labs.flatMap((l) => labParts(l, tr))
  const doneParts = allParts.filter((p) => p.done).length
  const pct = allParts.length ? (doneParts / allParts.length) * 100 : 0
  const nextLab = labs.find((l) => labParts(l, tr).some((p) => !p.done)) ?? labs[0]
  const videoCount = labs.filter((l) => l.hasVideo).length
  const testCount = labs.filter((l) => l.questionCount > 0).length
  const practiceCount = labs.filter((l) => l.hasPractice).length

  // Qoralama kursga yozilib bo'lmaydi: admin va muallif uni faqat ko'rib chiqadi
  const action = data.state === 'draft' ? null : mustPay ? (
    <>
      <Button size="lg" onClick={() => openChat({ courseId: course.id })} aria-label={t('courses.buy', { price: priceText })}>
        <Icon name="chat" className="size-4" />
        {priceText}
      </Button>
      {previewLab && (
        <ButtonLink to={user ? `/lab/${previewLab.id}` : '/kirish'} state={user ? undefined : loginState(`/lab/${previewLab.id}`)} size="lg" variant="outline">
          <Icon name="play" className="size-4" />
          {t('courses.tryFirst')}
        </ButtonLink>
      )}
      <p className="w-full text-sm text-ink-500">{t(previewLab ? 'courses.payNote' : 'courses.payNoteNoPreview')}</p>
    </>
  ) : !user ? (
    <ButtonLink to="/kirish" state={loginState(`/kurslar/${course.slug}`)} size="lg">
      {t('courses.loginToEnroll')}
      <Icon name="arrowRight" className="size-4" />
    </ButtonLink>
  ) : enrolled ? (
    <>
      <span className="inline-flex h-12 items-center gap-2 rounded-full bg-emerald-500/12 px-5 text-sm font-semibold text-emerald-800">
        <Icon name="checkCircle" className="size-5" />
        {t('courses.enrolled')}
      </span>
      {nextLab && (
        <ButtonLink to={`/lab/${nextLab.id}`} size="lg">
          <Icon name="play" className="size-4" />
          {t('pub.course.continue')}
        </ButtonLink>
      )}
    </>
  ) : (
    <Button size="lg" disabled={busy} onClick={enroll}>
      {t('courses.enroll')}
      <Icon name="arrowRight" className="size-4" />
    </Button>
  )
  const actionNote = enrollErr && (
    <p role="alert" className="w-full text-sm font-medium text-red-700">
      {enrollErr}
    </p>
  )

  return (
    <>
      <PageHeader
        crumbs={[
          { label: t('courses.title'), to: '/kurslar' },
          ...(place.group && place.direction ? [{ label: place.group.label, to: place.group.href }] : []),
          { label: cat.labelOf(course.category), to: cat.linkOf(course.category) },
          { label: course.title },
        ]}
        eyebrow={cat.labelOf(course.category)}
        title={course.title}
        lead={course.description ?? undefined}
        actions={
          <>
            {action}
            {actionNote}
          </>
        }
      />

      <Container className="grid gap-8 py-12 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-labelledby="course-contents">
          <h2 id="course-contents" className="text-2xl font-extrabold tracking-tight text-ink-100">
            {t('courses.contents')}
          </h2>
          <p className="mt-1.5 text-sm text-ink-500">{t('pub.course.labsLead')}</p>
          {data.state !== 'published' && (
            <p className="mt-4 flex items-start gap-2.5 rounded-2xl border border-brand-500/20 bg-brand-50 px-4 py-3 text-sm text-ink-300">
              <Icon name="help" className="mt-0.5 size-4 shrink-0 text-brand-600" />
              {t(data.state === 'draft' ? 'courses.draftNote' : 'courses.archivedNote')}
            </p>
          )}
          <div className="mt-6">
            {labs.length > 0 ? <LabStepList labs={labs} signedIn={!!user} preview={mustPay} /> : <EmptyState icon="flask" title={t('pub.course.noLabs')} />}
          </div>
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card data-reveal>
            <h2 className="text-base font-bold text-ink-100">{t('pub.course.aboutTitle')}</h2>
            <dl className="mt-4 divide-y divide-ink-100/6 text-sm">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="flex items-center gap-2 text-ink-500">
                  <Icon name="grid" className="size-4 text-brand-500" />
                  {t('pub.course.direction')}
                </dt>
                <dd className="text-right font-semibold text-ink-100">
                  <Link to={cat.linkOf(course.category)} className="hover:text-brand-700">
                    {cat.labelOf(course.category)}
                  </Link>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="flex items-center gap-2 text-ink-500">
                  <Icon name="star" className="size-4 text-brand-500" />
                  {t('courses.price')}
                </dt>
                <dd className={price > 0 ? 'font-bold text-brand-700 tabular-nums' : 'font-semibold text-emerald-800'}>{price > 0 ? priceText : t('courses.free')}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="flex items-center gap-2 text-ink-500">
                  <Icon name="flask" className="size-4 text-brand-500" />
                  {t('pub.course.labs')}
                </dt>
                <dd className="font-semibold text-ink-100 tabular-nums">{labs.length}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="flex items-center gap-2 text-ink-500">
                  <Icon name="play" className="size-4 text-brand-500" />
                  {t('pub.course.videos')}
                </dt>
                <dd className="font-semibold text-ink-100 tabular-nums">{videoCount}</dd>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <dt className="flex items-center gap-2 text-ink-500">
                  <Icon name="test" className="size-4 text-brand-500" />
                  {t('pub.course.tests')}
                </dt>
                <dd className="font-semibold text-ink-100 tabular-nums">{testCount}</dd>
              </div>
              {practiceCount > 0 && (
                <div className="flex items-center justify-between gap-3 py-2.5">
                  <dt className="flex items-center gap-2 text-ink-500">
                    <Icon name="keyboard" className="size-4 text-brand-500" />
                    {t('lab.tabs.practice')}
                  </dt>
                  <dd className="font-semibold text-ink-100 tabular-nums">{practiceCount}</dd>
                </div>
              )}
            </dl>
            {user && enrolled && allParts.length > 0 && (
              <div className="mt-4 rounded-2xl bg-ink-800 p-4">
                <p className="text-xs font-bold tracking-wide text-ink-300 uppercase">{t('pub.course.progress')}</p>
                <ProgressBar value={pct} label={t('pub.course.progress')} className="mt-2" />
              </div>
            )}
          </Card>
          <CertificateCard courseId={course.id} signedIn={!!user} hasTests={testCount + practiceCount > 0} />
          <div data-reveal className="rounded-3xl border border-sand-300 bg-sand-300/25 p-5">
            <p className="flex items-center gap-2 text-sm font-bold text-ink-100">
              <Icon name="bolt" className="size-4 text-sand-700" />
              {t('pub.course.xpTitle')}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-300">{t('pub.course.xpText')}</p>
            <Link to="/qanday-ishlaydi" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
              {t('pub.common.more')}
              <Icon name="arrowRight" className="size-4" />
            </Link>
          </div>
        </aside>
      </Container>
    </>
  )
}
