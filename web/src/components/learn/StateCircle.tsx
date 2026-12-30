import type { ReactNode } from 'react'
import { Icon } from '../icons/Icon'
import { cx } from '../ui'

export type LearnState = 'done' | 'current' | 'open' | 'locked'

const LOOK: Record<LearnState, string> = {
  done: 'border-emerald-600 text-emerald-600',
  current: 'border-dashed border-sand-500 text-sand-500',
  open: 'border-brand-300 text-brand-600',
  locked: 'border-ink-700 text-ink-500',
}

/**
 * Dars yoki bo'lim holati doirasi: tugallangan (yashil belgi), jarayonda (sariq punktir, ochiq kitob), yopiq (kulrang qulf).
 * open: navbatsiz ochiq dars, ichida children (tartib raqami) turadi.
 */
export function StateCircle({ state, children, className = 'size-10' }: { state: LearnState; children?: ReactNode; className?: string }) {
  return (
    <span aria-hidden="true" className={cx('grid shrink-0 place-items-center rounded-full border-2 bg-ink-900 text-sm font-bold tabular-nums', LOOK[state], className)}>
      {state === 'open' ? children : <Icon name={state === 'done' ? 'check' : state === 'locked' ? 'lock' : 'bookOpen'} className="size-1/2" />}
    </span>
  )
}
