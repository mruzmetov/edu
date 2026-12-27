import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LEGAL, LEGAL_UPDATED, type LegalDoc } from '../../content/legal'
import { PageHeader } from '../../components/layout/PageHeader'
import { Container } from '../../components/ui'
import { longDate } from '../../lib/dates'

const OTHER: Record<LegalDoc, { doc: LegalDoc; to: string }> = {
  terms: { doc: 'privacy', to: '/maxfiylik' },
  privacy: { doc: 'terms', to: '/shartlar' },
}

export const TermsPage = () => <LegalPage doc="terms" />
export const PrivacyPage = () => <LegalPage doc="privacy" />

/** /shartlar va /maxfiylik: foydalanish shartlari va maxfiylik siyosati */
function LegalPage({ doc }: { doc: LegalDoc }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language === 'ru' ? 'ru' : 'uz'
  const text = LEGAL[doc][lang]
  const other = OTHER[doc]

  return (
    <>
      <PageHeader crumbs={[{ label: text.title }]} eyebrow={t('legal.eyebrow')} title={text.title} lead={text.lead} />
      <Container className="py-12">
        <article className="mx-auto max-w-3xl">
          <p className="text-sm text-ink-500">{t('legal.updated', { date: longDate(`${LEGAL_UPDATED}T12:00:00Z`, lang) })}</p>
          <div className="mt-8 space-y-9">
            {text.sections.map((s) => (
              <section key={s.title} data-reveal>
                <h2 className="text-lg font-bold text-ink-100">{s.title}</h2>
                {s.items && (
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-300 marker:text-brand-500">
                    {s.items.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                )}
                {s.text?.map((p) => (
                  <p key={p} className="mt-3 text-sm leading-relaxed text-ink-300">
                    {p}
                  </p>
                ))}
              </section>
            ))}
          </div>
          <p className="mt-12 border-t border-ink-100/8 pt-6 text-sm text-ink-500">
            {t('legal.seeAlso')}{' '}
            <Link to={other.to} className="font-semibold text-brand-700 hover:underline">
              {LEGAL[other.doc][lang].title}
            </Link>
          </p>
        </article>
      </Container>
    </>
  )
}
