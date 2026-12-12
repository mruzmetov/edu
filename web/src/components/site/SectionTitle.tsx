import type { ReactNode } from 'react'

export function SectionTitle({ eyebrow, title, lead, action, center }: { eyebrow?: string; title: string; lead?: string; action?: ReactNode; center?: boolean }) {
  return (
    <div className={`flex flex-col gap-4 ${center ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between'}`}>
      <div className={center ? 'max-w-2xl' : 'max-w-2xl'}>
        {eyebrow && <p className="text-xs font-bold tracking-[0.18em] text-brand-600 uppercase">{eyebrow}</p>}
        <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-100 sm:text-4xl">{title}</h2>
        {lead && <p className="mt-3 text-ink-300">{lead}</p>}
      </div>
      {action}
    </div>
  )
}
