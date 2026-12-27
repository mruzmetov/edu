import type { ReactNode } from 'react'
import { Icon, type IconName } from '../icons/Icon'

export interface StepItem {
  title: ReactNode
  text?: ReactNode
  icon?: IconName
  meta?: ReactNode
}

/** Raqamlangan o'quv yo'li: chap tomonda vertikal chiziq bilan bog'langan raqamlar, o'ngda kartochkalar */
export function NumberedSteps({ items }: { items: StepItem[] }) {
  return (
    <ol className="relative space-y-4 before:absolute before:top-6 before:bottom-6 before:left-[1.375rem] before:w-px before:bg-brand-200">
      {items.map((s, i) => (
        <li key={i} data-reveal className="relative flex gap-4 sm:gap-5">
          <span className="relative z-10 grid size-11 shrink-0 place-items-center rounded-full bg-brand-500 text-sm font-extrabold text-white ring-4 ring-ink-950">
            {i + 1}
          </span>
          <div className="flex-1 rounded-3xl border border-ink-100/8 bg-ink-900 p-5 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h3 className="flex items-center gap-2 font-bold text-ink-100">
                {s.icon && <Icon name={s.icon} className="size-5 text-brand-500" />}
                {s.title}
              </h3>
              {s.meta}
            </div>
            {s.text && <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{s.text}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}
