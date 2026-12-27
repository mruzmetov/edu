import type { ReactNode } from 'react'
import { Icon, type IconName } from '../icons/Icon'
import { cx } from './cx'

const TONES = {
  brand: 'bg-brand-50 text-brand-600',
  amber: 'bg-sand-300/45 text-sand-700',
  rose: 'bg-rose-300/40 text-rose-700',
  success: 'bg-emerald-500/12 text-emerald-700',
} as const

/** KPI kartochkasi: ikonka, qiymat, nom va ixtiyoriy izoh */
export function StatCard({ icon, label, value, hint, tone = 'brand', className }: { icon: IconName; label: ReactNode; value: ReactNode; hint?: ReactNode; tone?: keyof typeof TONES; className?: string }) {
  return (
    <div data-reveal="soft" className={cx('rounded-3xl border border-ink-100/8 bg-ink-900 p-5 shadow-card', className)}>
      <div className="flex items-center gap-3">
        <span className={cx('grid size-10 place-items-center rounded-2xl', TONES[tone])}>
          <Icon name={icon} />
        </span>
        <p className="text-sm font-semibold text-ink-500">{label}</p>
      </div>
      <p className="mt-4 text-3xl font-extrabold tracking-tight text-ink-100 tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </div>
  )
}
