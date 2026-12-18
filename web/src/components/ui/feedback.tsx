import type { ReactNode } from 'react'
import { Icon, type IconName } from '../icons/Icon'
import { cx } from './cx'

/** Bo'sh holat: ma'lumot yo'q bo'lganda */
export function EmptyState({ icon = 'sparkle', title, text, action, className }: { icon?: IconName; title: ReactNode; text?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cx('flex flex-col items-center rounded-3xl border border-dashed border-ink-100/12 bg-ink-900/60 px-6 py-12 text-center', className)}>
      <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon name={icon} className="size-6" />
      </span>
      <p className="mt-4 font-bold text-ink-100">{title}</p>
      {text && <p className="mt-1 max-w-md text-sm text-ink-500">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** Yuklanish skeleti */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-2xl bg-ink-800', className)} aria-hidden="true" />
}

/** Xato xabari (role="alert") */
export function ErrorNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p role="alert" className={cx('flex items-start gap-2 rounded-2xl border border-red-500/25 bg-red-500/5 px-4 py-3 text-sm text-red-700', className)}>
      <Icon name="help" className="mt-0.5 size-4" />
      <span>{children}</span>
    </p>
  )
}

/** Gorizontal progress chizig'i (0-100) */
export function ProgressBar({ value, label, className }: { value: number; label?: string; className?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)))
  return (
    <div className={cx('flex items-center gap-3', className)}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-800" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600" style={{ width: `${v}%` }} />
      </div>
      <span className="w-10 text-right text-xs font-bold text-ink-300 tabular-nums">{v}%</span>
    </div>
  )
}
