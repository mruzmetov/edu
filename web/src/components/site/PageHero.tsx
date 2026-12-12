import type { IconType } from 'react-icons'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LuChevronRight } from 'react-icons/lu'

/** Ichki sahifalar uchun sarlavha banneri va "non bo'laklari" (breadcrumbs) */
export function PageHero({ title, lead, crumbs = [], icon: Icon }: { title: string; lead?: string | null; crumbs?: { to?: string; label: string }[]; icon?: IconType }) {
  const { t } = useTranslation()
  return (
    <section className="relative overflow-hidden border-b border-ink-100/5 bg-gradient-to-br from-lavender-300/60 via-ink-950 to-rose-300/40">
      <div className="pointer-events-none absolute -top-24 right-10 size-72 rounded-full bg-sand-300/40 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-5 py-14 text-center sm:py-20">
        <nav aria-label="breadcrumb" className="flex flex-wrap items-center justify-center gap-2 text-sm text-ink-500">
          <Link to="/" className="hover:text-brand-600">
            {t('course.home')}
          </Link>
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-2">
              <LuChevronRight className="size-3.5" aria-hidden="true" />
              {c.to ? (
                <Link to={c.to} className="hover:text-brand-600">
                  {c.label}
                </Link>
              ) : (
                <span className="text-ink-300">{c.label}</span>
              )}
            </span>
          ))}
        </nav>
        {Icon && (
          <span className="mx-auto mt-6 grid size-14 place-items-center rounded-2xl bg-ink-900 text-brand-600 shadow-md" aria-hidden="true">
            <Icon className="size-7" />
          </span>
        )}
        <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-extrabold tracking-tight text-ink-100 sm:text-5xl">{title}</h1>
        {lead && <p className="mx-auto mt-4 max-w-2xl text-ink-300">{lead}</p>}
      </div>
    </section>
  )
}
