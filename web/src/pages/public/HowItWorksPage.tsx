import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '../../components/icons/Icon'
import { PageHeader } from '../../components/layout/PageHeader'
import { CtaBand, ctaGhostClass } from '../../components/public/CtaBand'
import { NumberedSteps } from '../../components/public/NumberedSteps'
import { Badge, ButtonLink, Card, Container, SectionHeading } from '../../components/ui'

interface TitleText {
  title: string
  text: string
}
interface XpRow {
  step: string
  condition: string
  xp: string
}

const OVERVIEW_ICONS: IconName[] = ['users', 'globe', 'clock', 'target']
const STEP_ICONS: IconName[] = ['user', 'book', 'play', 'slides', 'test', 'flask', 'calendar', 'qr']
/** Qadamlar ro'yxatida XP belgisi chiqadigan bosqichlar (3-6 qadamlar) */
const STEP_XP: Record<number, string> = { 2: '+30 XP', 3: '+30 XP', 4: '+40 XP', 5: '+20 XP' }

const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])

/** /qanday-ishlaydi: o'quv yo'li (kim uchun, nima kerak, davomiyligi, natija), raqamlangan bosqichlar va XP jadvali */
export function HowItWorksPage() {
  const { t } = useTranslation()
  const overview = list<TitleText>(t('pub.how.overview', { returnObjects: true }))
  const steps = list<TitleText>(t('pub.how.steps', { returnObjects: true }))
  const rows = list<XpRow>(t('pub.how.xpRows', { returnObjects: true }))

  return (
    <>
      <PageHeader
        crumbs={[{ label: t('nav.howItWorks') }]}
        eyebrow={t('pub.how.eyebrow')}
        title={t('pub.how.title')}
        lead={t('pub.how.lead')}
        actions={
          <ButtonLink to="/kirish" size="lg">
            {t('pub.common.telegramLogin')}
            <Icon name="arrowRight" className="size-4" />
          </ButtonLink>
        }
      >
        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {overview.map((o, i) => (
            <li key={o.title} data-reveal className="rounded-3xl border border-ink-100/8 bg-ink-900/90 p-5 shadow-card">
              <span className="grid size-10 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                <Icon name={OVERVIEW_ICONS[i % OVERVIEW_ICONS.length]} className="size-5" />
              </span>
              <p className="mt-4 text-xs font-bold tracking-[0.14em] text-brand-600 uppercase">{o.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-300">{o.text}</p>
            </li>
          ))}
        </ul>
      </PageHeader>

      <Container className="grid gap-12 py-16 lg:grid-cols-[minmax(0,1fr)_400px]">
        <section aria-labelledby="how-path">
          <SectionHeading id="how-path" title={t('pub.how.pathTitle')} lead={t('pub.how.pathLead')} />
          <div className="mt-8">
            <NumberedSteps
              items={steps.map((s, i) => ({
                title: s.title,
                text: s.text,
                icon: STEP_ICONS[i],
                meta: STEP_XP[i] ? <Badge tone="amber">{STEP_XP[i]}</Badge> : undefined,
              }))}
            />
          </div>
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start" aria-labelledby="how-xp">
          <Card data-reveal>
            <h2 id="how-xp" className="flex items-center gap-2 text-lg font-extrabold text-ink-100">
              <Icon name="bolt" className="size-5 text-sand-500" />
              {t('pub.how.xpTitle')}
            </h2>
            <p className="mt-1.5 text-sm text-ink-500">{t('pub.how.xpLead')}</p>
            <div className="mt-4 overflow-hidden rounded-2xl border border-ink-100/8">
              <table className="w-full text-left text-sm">
                <thead className="bg-ink-800 text-xs tracking-wide text-ink-500 uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-bold">
                      {t('pub.how.xpCols.step')}
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-bold">
                      {t('pub.how.xpCols.condition')}
                    </th>
                    <th scope="col" className="px-4 py-2.5 text-right font-bold">
                      {t('pub.how.xpCols.xp')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100/6">
                  {rows.map((r) => (
                    <tr key={r.step}>
                      <th scope="row" className="px-4 py-3 font-semibold text-ink-100">
                        {r.step}
                      </th>
                      <td className="px-4 py-3 text-ink-500">{r.condition}</td>
                      <td className="px-4 py-3 text-right font-extrabold text-brand-600 tabular-nums">{r.xp}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-brand-50">
                  <tr>
                    <th scope="row" colSpan={2} className="px-4 py-3 font-bold text-ink-100">
                      {t('pub.how.xpTotal')}
                    </th>
                    <td className="px-4 py-3 text-right font-extrabold text-brand-700 tabular-nums">{t('pub.how.xpTotalValue')}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>
          <div data-reveal className="bg-brand-gradient rounded-3xl p-6 text-white shadow-pop">
            <p className="flex items-center gap-2 text-sm font-bold tracking-wide text-white/80 uppercase">
              <Icon name="trend" className="size-4" />
              {t('pub.how.levelTitle')}
            </p>
            <p className="mt-2 text-4xl font-extrabold tracking-tight">500 XP</p>
            <p className="mt-2 text-sm leading-relaxed text-white/80">{t('pub.how.levelText')}</p>
          </div>
        </aside>
      </Container>

      <Container className="pb-20">
        <CtaBand title={t('pub.how.ctaTitle')} text={t('pub.how.ctaText')}>
          <ButtonLink to="/kirish" variant="light" size="lg">
            {t('pub.common.telegramLogin')}
            <Icon name="arrowRight" className="size-4" />
          </ButtonLink>
          <Link to="/kurslar" className={ctaGhostClass}>
            {t('pub.common.allCourses')}
          </Link>
        </CtaBand>
      </Container>
    </>
  )
}
