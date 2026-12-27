import type { ReactNode } from 'react'
import { cx } from './cx'

/** Bo'lim sarlavhasi: kichik ustki yozuv, sarlavha, izoh va o'ngda havola */
export function SectionHeading({ eyebrow, title, lead, action, center = false, id }: { eyebrow?: ReactNode; title: ReactNode; lead?: ReactNode; action?: ReactNode; center?: boolean; id?: string }) {
  return (
    <div className={cx('flex flex-wrap items-end justify-between gap-4', center && 'flex-col items-center text-center')}>
      <div data-reveal className={cx('max-w-2xl', center && 'mx-auto')}>
        {eyebrow && <p className="text-xs font-bold tracking-[0.18em] text-brand-600 uppercase">{eyebrow}</p>}
        <h2 id={id} className="mt-2 text-3xl font-extrabold tracking-tight text-ink-100 sm:text-4xl">{title}</h2>
        {lead && <p className="mt-3 text-base leading-relaxed text-ink-300">{lead}</p>}
      </div>
      {action}
    </div>
  )
}
