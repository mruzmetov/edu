import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { TELEGRAM_CHANNEL_URL } from '../../config/site'
import { TelegramIcon } from '../../components/brand/TelegramIcon'
import { Icon, type IconName } from '../../components/icons/Icon'
import { PageHeader } from '../../components/layout/PageHeader'
import { CtaBand, ctaGhostClass } from '../../components/public/CtaBand'
import { NumberedSteps } from '../../components/public/NumberedSteps'
import { Badge, ButtonAnchor, ButtonLink, Container, SectionHeading } from '../../components/ui'

interface TitleText {
  title: string
  text: string
}

const FEATURE_ICONS: IconName[] = ['trend', 'calendar', 'award', 'shield']
const list = (v: unknown): TitleText[] => (Array.isArray(v) ? (v as TitleText[]) : [])

/** /oqituvchilar: o'qituvchi imkoniyatlari, boshlash bosqichlari va attestatsiya */
export function TeachersPage() {
  const { t } = useTranslation()
  const features = list(t('pub.teachers.features', { returnObjects: true }))
  const start = list(t('pub.teachers.start', { returnObjects: true }))

  return (
    <>
      <PageHeader
        crumbs={[{ label: t('nav.teach') }]}
        eyebrow={t('pub.teachers.eyebrow')}
        title={t('pub.teachers.title')}
        lead={t('pub.teachers.lead')}
        actions={
          <>
            <ButtonLink to="/kirish" size="lg">
              {t('pub.teachers.login')}
              <Icon name="arrowRight" className="size-4" />
            </ButtonLink>
            <ButtonAnchor href={TELEGRAM_CHANNEL_URL} variant="outline" size="lg">
              <TelegramIcon className="size-4" />
              {t('pub.common.telegramChannel')}
            </ButtonAnchor>
          </>
        }
      />

      <Container className="py-16">
        <section aria-labelledby="teachers-features">
          <SectionHeading id="teachers-features" title={t('pub.teachers.featuresTitle')} />
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f, i) => (
              <li key={f.title} data-reveal className="flex flex-col rounded-3xl border border-ink-100/8 bg-ink-900 p-6 shadow-card">
                <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                  <Icon name={FEATURE_ICONS[i % FEATURE_ICONS.length]} className="size-6" />
                </span>
                <h3 className="mt-5 text-lg font-bold text-ink-100">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{f.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-16 grid gap-10 lg:grid-cols-[minmax(0,1fr)_420px]">
          <section aria-labelledby="teachers-start">
            <SectionHeading id="teachers-start" title={t('pub.teachers.startTitle')} />
            <div className="mt-8">
              <NumberedSteps items={start.map((s) => ({ title: s.title, text: s.text }))} />
            </div>
          </section>

          <section aria-labelledby="teachers-att" data-reveal="scale" className="bg-brand-gradient relative self-start overflow-hidden rounded-[2rem] p-8 text-white shadow-pop">
            <div className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-white/10 blur-2xl" />
            <Badge tone="onDark" className="relative">
              {t('pub.teachers.attBadge')}
            </Badge>
            <h2 id="teachers-att" className="relative mt-4 text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">
              {t('pub.teachers.attTitle')}
            </h2>
            <p className="relative mt-3 text-sm leading-relaxed text-white/80">{t('pub.teachers.attText')}</p>
            <ButtonLink to="/attestatsiya" variant="light" className="relative mt-6">
              {t('pub.teachers.attButton')}
              <Icon name="arrowRight" className="size-4" />
            </ButtonLink>
          </section>
        </div>
      </Container>

      <Container className="pb-20">
        <CtaBand title={t('pub.teachers.ctaTitle')} text={t('pub.teachers.ctaText')}>
          <ButtonAnchor href={TELEGRAM_CHANNEL_URL} variant="light" size="lg">
            <TelegramIcon className="size-4" />
            {t('pub.common.telegramChannel')}
          </ButtonAnchor>
          <Link to="/yordam" className={ctaGhostClass}>
            {t('nav.help')}
          </Link>
        </CtaBand>
      </Container>
    </>
  )
}
