import type { ReactNode } from 'react'
import { cx } from './cx'

export type BadgeTone = 'brand' | 'amber' | 'rose' | 'success' | 'danger' | 'neutral' | 'onDark'

const TONES: Record<BadgeTone, string> = {
  brand: 'bg-brand-50 text-brand-700',
  amber: 'bg-sand-300/45 text-sand-700',
  rose: 'bg-rose-300/40 text-[#8f2d5a]',
  success: 'bg-emerald-500/12 text-emerald-800',
  danger: 'bg-red-500/10 text-red-700',
  neutral: 'bg-ink-800 text-ink-300',
  onDark: 'bg-white/15 text-white',
}

export function Badge({ tone = 'brand', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase', TONES[tone], className)}>
      {children}
    </span>
  )
}
