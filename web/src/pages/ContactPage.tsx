import { useTranslation } from 'react-i18next'
import { PageHero } from '../components/site/PageHero'
import { LeadForm } from '../components/site/LeadForm'
import { useAuth } from '../lib/auth'
import { FaTelegramPlane } from 'react-icons/fa'
import { LuClock } from 'react-icons/lu'

export function ContactPage() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const cards = [
    { icon: FaTelegramPlane, title: t('contact.telegram'), body: '@ixtidor_bot', desc: t('contact.telegramDesc'), href: 'https://t.me/ixtidor_bot', tone: 'bg-lavender-100 text-brand-600' },
    { icon: LuClock, title: t('contact.hours'), body: t('contact.hoursValue'), tone: 'bg-lavender-100 text-brand-600' },
  ]
  return (
    <>
      <PageHero title={t('contact.title')} lead={t('contact.lead')} crumbs={[{ label: t('contact.title') }]} />
      <section className="mx-auto grid max-w-6xl gap-8 px-5 py-14 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          {cards.map((c) => (
            <div key={c.title} className="flex gap-4 rounded-3xl border border-ink-100/10 bg-ink-900 p-6">
              <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${c.tone}`} aria-hidden="true">
                <c.icon className="size-6" />
              </span>
              <div>
                <p className="text-xs font-bold tracking-wide text-ink-500 uppercase">{c.title}</p>
                {c.href ? (
                  <a href={c.href} target="_blank" rel="noreferrer" className="mt-1 block text-lg font-bold text-brand-600 hover:underline">
                    {c.body}
                  </a>
                ) : (
                  <p className="mt-1 text-lg font-bold text-ink-100">{c.body}</p>
                )}
                {c.desc && <p className="mt-1 text-sm text-ink-300">{c.desc}</p>}
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-3xl border border-ink-100/10 bg-ink-900 p-6 shadow-xl shadow-brand-500/5 sm:p-8">
          <h2 className="text-2xl font-extrabold text-ink-100">{t('contact.formTitle')}</h2>
          <div className="mt-6">
            <LeadForm defaultName={user?.firstName ?? ''} />
          </div>
        </div>
      </section>
    </>
  )
}
