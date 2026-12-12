import type { IconType } from 'react-icons'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { LuChevronRight } from 'react-icons/lu'
import { assetUrl } from '../../lib/asset'

/** Ichki sahifalar uchun sarlavha banneri va "non bo'laklari" (breadcrumbs) */
export function PageHero({
  title,
  lead,
  crumbs = [],
  icon: Icon,
  image,
}: {
  title: string
  lead?: string | null
  crumbs?: { to?: string; label: string }[]
  icon?: IconType
  /** Fon rasmi: ustiga to'q qatlam qo'yiladi, matn oq rangda */
  image?: string | null
}) {
  const { t } = useTranslation()
  const dark = !!image
  const muted = dark ? 'text-white/80' : 'text-ink-500'
  const hover = dark ? 'hover:text-white' : 'hover:text-brand-600'
  return (
    <section className={`relative overflow-hidden border-b border-ink-100/5 ${dark ? 'bg-ink-100' : 'bg-lavender-100'}`}>
      {image && (
        <>
          <img src={assetUrl(image)} alt="" className="absolute inset-0 size-full object-cover" />
          <div className="absolute inset-0 bg-ink-100/65" aria-hidden="true" />
        </>
      )}
      <div className="relative mx-auto max-w-7xl px-5 py-14 text-center sm:py-20">
        <nav aria-label="breadcrumb" className={`flex flex-wrap items-center justify-center gap-2 text-sm ${muted}`}>
          <Link to="/" className={hover}>
            {t('course.home')}
          </Link>
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-2">
              <LuChevronRight className="size-3.5" aria-hidden="true" />
              {c.to ? (
                <Link to={c.to} className={hover}>
                  {c.label}
                </Link>
              ) : (
                <span className={dark ? 'text-white' : 'text-ink-300'}>{c.label}</span>
              )}
            </span>
          ))}
        </nav>
        {Icon && (
          <span className="mx-auto mt-6 grid size-14 place-items-center rounded-2xl bg-ink-900 text-brand-600 shadow-md" aria-hidden="true">
            <Icon className="size-7" />
          </span>
        )}
        <h1 className={`mx-auto mt-4 max-w-3xl text-4xl font-extrabold tracking-tight sm:text-5xl ${dark ? 'text-white' : 'text-ink-100'}`}>{title}</h1>
        {lead && <p className={`mx-auto mt-4 max-w-2xl ${dark ? 'text-white/85' : 'text-ink-300'}`}>{lead}</p>}
      </div>
    </section>
  )
}
