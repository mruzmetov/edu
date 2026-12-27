import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../icons/Icon'
import { Container } from '../ui'

export interface Crumb {
  label: string
  to?: string
}

/** "Yo'l" (breadcrumb): Bosh sahifa / ... / joriy sahifa */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const { t } = useTranslation()
  const all: Crumb[] = [{ label: t('layout.home'), to: '/' }, ...items]
  return (
    <nav aria-label={t('layout.breadcrumb')}>
      <ol className="flex flex-wrap items-center gap-1 text-sm text-ink-500">
        {all.map((c, i) => {
          const last = i === all.length - 1
          return (
            <li key={i} className="flex items-center gap-1">
              {i > 0 && <Icon name="chevronRight" className="size-3.5 text-ink-500/70" />}
              {last || !c.to ? (
                <span aria-current={last ? 'page' : undefined} className={last ? 'font-semibold text-ink-300' : undefined}>
                  {c.label}
                </span>
              ) : (
                <Link to={c.to} className="hover:text-brand-700">
                  {c.label}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/**
 * Ommaviy sahifa sarlavhasi: yo'l, ustki yozuv, sarlavha, izoh va o'ng tomonda amallar.
 * Yumshoq lilak gradientli fon bilan (namunadagi kayfiyat).
 */
export function PageHeader({ crumbs, eyebrow, title, lead, actions, children }: { crumbs?: Crumb[]; eyebrow?: ReactNode; title: ReactNode; lead?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <div className="relative overflow-hidden border-b border-ink-100/6">
      <div data-parallax="0.25" className="pointer-events-none absolute -top-40 right-0 h-80 w-[36rem] rounded-full bg-lavender-300/50 blur-[100px]" />
      <div data-parallax="-0.15" className="pointer-events-none absolute -bottom-40 left-10 h-72 w-96 rounded-full bg-rose-300/25 blur-[100px]" />
      <Container className="relative py-10 lg:py-14">
        {crumbs && <Breadcrumbs items={crumbs} />}
        <div className="mt-5 flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-3xl">
            {eyebrow && <p data-reveal className="text-xs font-bold tracking-[0.18em] text-brand-600 uppercase">{eyebrow}</p>}
            <h1 data-reveal className="mt-2 text-4xl font-extrabold tracking-tight text-ink-100 sm:text-5xl">{title}</h1>
            {lead && <p data-reveal className="mt-4 text-base leading-relaxed text-ink-300 sm:text-lg">{lead}</p>}
          </div>
          {actions && <div data-reveal className="flex flex-wrap gap-3">{actions}</div>}
        </div>
        {children}
      </Container>
    </div>
  )
}
