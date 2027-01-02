import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BannerCarousel } from '../../components/home/BannerCarousel'
import { CategoryMarquee } from '../../components/home/CategoryMarquee'
import { TestModeNotice } from '../../components/home/TestModeNotice'
import { Icon, type IconName } from '../../components/icons/Icon'
import { CourseCard, CourseCardSkeleton, type CourseCardData } from '../../components/public/CourseCard'
import { CourseGroupCard } from '../../components/public/CourseGroupCard'
import { catalogEntries } from '../../lib/courseGroups'
import { CtaBand, ctaGhostClass } from '../../components/public/CtaBand'
import { DirectionCard, useDirections } from '../../components/public/DirectionCard'
import { Badge, ButtonLink, Container, SectionHeading, Skeleton } from '../../components/ui'
import { useApi } from '../../lib/useApi'
import { useBanners } from '../../lib/useBanners'

const STEP_ICONS: IconName[] = ['play', 'slides', 'test', 'flask']

interface HowStep {
  title: string
  text: string
  xp: string
}

/** Bosh sarlavha qatori: matn qator ichidan ko'tarilib chiqadi. Pastki zaxira "y", "g" harflari kesilmasligi uchun. */
function HeroLine({ children, className = '' }: { children: string; className?: string }) {
  return (
    <span className="-mb-[0.18em] block overflow-hidden pb-[0.18em]">
      <span data-reveal="line" className={`block ${className}`}>{children}</span>
    </span>
  )
}

export function HomePage() {
  const { t, i18n } = useTranslation()
  const banners = useBanners('hero')
  const directions = useDirections()
  // Kurslar sahifasi bilan bir xil so'rov: tanlangan kurslar uchun birinchi 3 tasi olinadi
  const { data: courses, loading } = useApi<{ data: CourseCardData[] }>(`/courses?lang=${i18n.language}`)
  const entries = catalogEntries(courses?.data ?? [])
  const featured = entries.slice(0, 3)
  const steps = t('pub.home.steps', { returnObjects: true }) as unknown
  const howSteps: HowStep[] = Array.isArray(steps) ? (steps as HowStep[]) : []

  // Faqat haqiqatga mos ko'rsatkichlar: kurslar soni bazadan olinadi (e'lon qilingan kurs bo'lmasa ko'rsatilmaydi),
  // qolganlari platformaning doimiy xususiyatlari. O'ylab topilgan baho yoki o'quvchilar soni yozilmaydi.
  const courseCount = entries.length
  const stats = [
    ...(courseCount > 0 ? [{ value: String(courseCount), label: t('stats.courses') }] : []),
    { value: 'QR', label: t('stats.qr') },
    { value: '2', label: t('stats.langs') },
    { value: 'AI', label: t('stats.assistant') },
    ...(courseCount > 0 ? [] : [{ value: 'XP', label: t('stats.xp') }]),
  ]

  return (
    <>
      <TestModeNotice />
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div data-parallax="0.3" className="pointer-events-none absolute top-0 left-1/3 h-[480px] w-[640px] rounded-full bg-teal-200/30 blur-[120px]" />
        <div data-parallax="-0.2" className="pointer-events-none absolute right-0 bottom-0 h-[360px] w-[520px] rounded-full bg-sky-300/40 blur-[120px]" />
        <Container className="relative grid items-center gap-12 py-14 lg:grid-cols-[1.1fr_1fr] lg:py-20">
          <div>
            <p data-reveal className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-ink-900/70 px-3.5 py-1.5 text-sm font-semibold text-brand-700">
              <span className="size-1.5 rounded-full bg-brand-500" />
              {t('hero.eyebrow')}
            </p>
            <h1 className="mt-6 text-5xl leading-[1.02] font-extrabold tracking-tight text-ink-100 sm:text-6xl xl:text-7xl">
              <HeroLine>{t('hero.line1')}</HeroLine>{' '}
              <HeroLine className="text-brand-600">{t('hero.line2')}</HeroLine>{' '}
              <HeroLine>{t('hero.line3')}</HeroLine>
            </h1>
            <p data-reveal className="mt-6 max-w-lg text-base leading-relaxed text-ink-300 sm:text-lg">{t('hero.lead')}</p>
            <div data-reveal className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/kirish" size="lg" className="pr-2">
                {t('hero.start')}
                <span className="grid size-8 place-items-center rounded-full bg-white/20">
                  <Icon name="arrowRight" className="size-4" />
                </span>
              </ButtonLink>
              <ButtonLink to="/kurslar" size="lg" variant="outline">
                {t('hero.browse')}
              </ButtonLink>
            </div>
            <dl data-reveal aria-label={t('pub.home.statsLabel')} className="mt-12 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-ink-700 pt-8 sm:grid-cols-4">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col-reverse">
                  <dt className="mt-1 text-xs leading-snug text-ink-500">{s.label}</dt>
                  <dd className="flex items-center gap-1 text-2xl font-extrabold tracking-tight text-ink-100">
                    {s.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Yuklanayotganda joy band qilinadi; faol banner bo'lmasa karusel ko'rsatilmaydi */}
          {banners === null ? (
            <Skeleton className="min-h-[380px] rounded-[2rem] lg:min-h-[460px]" />
          ) : (
            banners.length > 0 && <BannerCarousel banners={banners} className="min-h-[380px] lg:min-h-[460px]" />
          )}
        </Container>
      </section>

      <CategoryMarquee />

      {/* Yo'nalishlar */}
      <Container className="py-20">
        <section aria-labelledby="home-directions">
          <SectionHeading
            id="home-directions"
            eyebrow={t('pub.home.directionsEyebrow')}
            title={t('pub.home.directionsTitle')}
            lead={t('pub.home.directionsLead')}
            action={
              <ButtonLink to="/yonalishlar" variant="outline">
                {t('pub.home.allDirections')}
                <Icon name="arrowRight" className="size-4" />
              </ButtonLink>
            }
          />
          <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-4">
            {directions.map((d) => (
              <li key={d.id}>
                <DirectionCard direction={d} compact />
              </li>
            ))}
          </ul>
        </section>
      </Container>

      {/* Qanday ishlaydi: 4 qadam */}
      <section aria-labelledby="home-how" className="border-y border-ink-700 bg-ink-900/70 py-20">
        <Container>
          <SectionHeading id="home-how" center eyebrow={t('pub.home.howEyebrow')} title={t('pub.home.howTitle')} lead={t('pub.home.howLead')} />
          <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {howSteps.map((s, i) => (
              <li key={i} data-reveal className="relative flex flex-col rounded-3xl border border-ink-700 bg-ink-900 p-6 shadow-card">
                <div className="flex items-center justify-between">
                  <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                    <Icon name={STEP_ICONS[i % STEP_ICONS.length]} className="size-6" />
                  </span>
                  <span className="text-4xl font-extrabold text-brand-100" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-ink-100">{s.title}</h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-ink-500">{s.text}</p>
                <Badge tone="amber" className="mt-5 w-fit">
                  {s.xp}
                </Badge>
              </li>
            ))}
          </ol>
          <div data-reveal className="mt-6 flex flex-col items-start gap-5 rounded-3xl border border-brand-100 bg-brand-50/70 p-6 sm:flex-row sm:items-center">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-500 text-white">
              <Icon name="qr" className="size-6" />
            </span>
            <div className="flex-1">
              <h3 className="font-bold text-ink-100">{t('pub.home.certTitle')}</h3>
              <p className="mt-1 text-sm text-ink-300">{t('pub.home.certText')}</p>
            </div>
            <Link to="/qanday-ishlaydi" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline">
              {t('pub.home.howMore')}
              <Icon name="arrowRight" className="size-4" />
            </Link>
          </div>
        </Container>
      </section>

      {/* Tanlangan kurslar */}
      {(loading || featured.length > 0) && (
        <Container className="py-20">
          <section aria-labelledby="home-featured">
            <SectionHeading
              id="home-featured"
              eyebrow={t('pub.home.featuredEyebrow')}
              title={t('pub.home.featuredTitle')}
              lead={t('pub.home.featuredLead')}
              action={
                <ButtonLink to="/kurslar" variant="outline">
                  {t('pub.common.allCourses')}
                  <Icon name="arrowRight" className="size-4" />
                </ButtonLink>
              }
            />
            <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {loading && featured.length === 0
                ? [0, 1, 2].map((i) => (
                    <li key={i}>
                      <CourseCardSkeleton />
                    </li>
                  ))
                : featured.map((e) => (
                    <li key={e.key}>
                      {e.group ? <CourseGroupCard group={e.group} options={e.options} as="h3" /> : <CourseCard course={e.course} as="h3" />}
                    </li>
                  ))}
            </ul>
          </section>
        </Container>
      )}

      {/* Chaqiriq */}
      <Container className="pb-20">
        <CtaBand title={t('pub.home.ctaTitle')} text={t('pub.home.ctaText')}>
          <ButtonLink to="/kirish" variant="light" size="lg">
            {t('pub.home.ctaRegister')}
            <Icon name="arrowRight" className="size-4" />
          </ButtonLink>
          <Link to="/kurslar" className={ctaGhostClass}>
            {t('pub.home.ctaBrowse')}
          </Link>
        </CtaBand>
      </Container>
    </>
  )
}
