import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

/** Asosiy oq kartochka: yumaloq burchak, nozik chegara va soya */
export function Card({ className, padded = true, ...p }: HTMLAttributes<HTMLDivElement> & { padded?: boolean }) {
  return <div {...p} className={cx('rounded-3xl border border-ink-100/8 bg-ink-900 shadow-card', padded && 'p-5 sm:p-6', className)} />
}

export function CardHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-base font-bold text-ink-100">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
