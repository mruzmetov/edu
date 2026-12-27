import type { ReactNode } from 'react'

/** Kabinet ichidagi sahifa sarlavhasi: ustki yozuv, sarlavha, izoh, o'ngda amallar */
export function PanelPageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: ReactNode; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div data-reveal="soft" className="min-w-0">
        {eyebrow && <p className="text-xs font-bold tracking-[0.16em] text-brand-600 uppercase">{eyebrow}</p>}
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink-100 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div data-reveal="soft" className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
