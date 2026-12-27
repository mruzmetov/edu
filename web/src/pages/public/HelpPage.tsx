import { useTranslation } from 'react-i18next'
import { TELEGRAM_CHANNEL_URL } from '../../config/site'
import { SUPPORT_BOT, SUPPORT_BOT_URL, SUPPORT_PHONE, SUPPORT_PHONE_DISPLAY } from '../../../../shared/contact'
import { openChat } from '../../lib/chatBus'
import { TelegramIcon } from '../../components/brand/TelegramIcon'
import { Icon } from '../../components/icons/Icon'
import { PageHeader } from '../../components/layout/PageHeader'
import { Button, ButtonLink, Card, Container } from '../../components/ui'

interface Faq {
  q: string
  a: string
}

/** /yordam: savol-javoblar (details/summary) va bog'lanish kartochkasi */
export function HelpPage() {
  const { t } = useTranslation()
  const raw = t('pub.help.faq', { returnObjects: true }) as unknown
  const faq: Faq[] = Array.isArray(raw) ? (raw as Faq[]) : []

  return (
    <>
      <PageHeader crumbs={[{ label: t('nav.help') }]} eyebrow={t('pub.help.eyebrow')} title={t('pub.help.title')} lead={t('pub.help.lead')} />

      <Container className="grid gap-8 py-12 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section aria-label={t('pub.help.title')} className="space-y-3">
          {faq.map((f, i) => (
            <details key={i} data-reveal className="group rounded-3xl border border-ink-100/8 bg-ink-900 shadow-card open:border-brand-200" open={i === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-3xl px-5 py-4 font-bold text-ink-100 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-brand-500 [&::-webkit-details-marker]:hidden">
                {f.q}
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600 transition group-open:rotate-180 motion-reduce:transition-none">
                  <Icon name="chevronDown" className="size-4" />
                </span>
              </summary>
              <p className="px-5 pb-5 text-sm leading-relaxed text-ink-300">{f.a}</p>
            </details>
          ))}
        </section>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div data-reveal className="bg-brand-gradient relative overflow-hidden rounded-3xl p-6 text-white shadow-pop">
            <div className="pointer-events-none absolute -top-16 -right-12 size-48 rounded-full bg-white/10 blur-2xl" />
            <span className="relative grid size-12 place-items-center rounded-2xl bg-white/15">
              <TelegramIcon className="size-6" />
            </span>
            <h2 className="relative mt-4 text-xl font-extrabold">{t('pub.help.contactTitle')}</h2>
            <p className="relative mt-1.5 text-sm leading-relaxed text-white/80">{t('pub.help.contactText')}</p>
            <Button variant="light" block className="relative mt-5" onClick={() => openChat()}>
              <Icon name="chat" className="size-4" />
              {t('pub.help.contactButton')}
            </Button>
            <dl className="relative mt-5 space-y-2.5 text-sm">
              <div>
                <dt className="text-xs text-white/70">{t('pub.help.contactPhone')}</dt>
                <dd>
                  <a href={`tel:${SUPPORT_PHONE}`} className="font-bold underline-offset-4 hover:underline">
                    {SUPPORT_PHONE_DISPLAY}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-white/70">{t('pub.help.contactBot')}</dt>
                <dd>
                  <a href={SUPPORT_BOT_URL} target="_blank" rel="noopener" className="font-semibold underline-offset-4 hover:underline">
                    @{SUPPORT_BOT}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-white/70">{t('pub.help.contactChannel')}</dt>
                <dd>
                  <a href={TELEGRAM_CHANNEL_URL} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 font-semibold underline-offset-4 hover:underline">
                    Telegram
                    <Icon name="external" className="size-3.5" />
                  </a>
                </dd>
              </div>
            </dl>
          </div>
          <Card data-reveal>
            <span className="grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand-600">
              <Icon name="sparkle" className="size-5" />
            </span>
            <h2 className="mt-4 text-base font-bold text-ink-100">{t('pub.help.howTitle')}</h2>
            <p className="mt-1 text-sm text-ink-500">{t('pub.help.howText')}</p>
            <ButtonLink to="/qanday-ishlaydi" variant="soft" block className="mt-4">
              {t('pub.help.howButton')}
              <Icon name="arrowRight" className="size-4" />
            </ButtonLink>
          </Card>
        </aside>
      </Container>
    </>
  )
}
