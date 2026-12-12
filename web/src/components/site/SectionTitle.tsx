import type { ReactNode } from 'react'

export function SectionTitle({ eyebrow, title, lead, action, center }: { eyebrow?: string; title: string; lead?: string; action?: ReactNode; center?: boolean }) {
  return (
    <div className={`flex flex-col gap-4 ${center ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between'}`}>
      <div className={center ? 'max-w-2xl' : 'max-w-2xl'}>
        {eyebrow && <p className="inline-block rounded-full bg-rose-100 px-3 py-1 text-xs font-bold tracking-wide text-rose-700 uppercase">{eyebrow}</p>}
        <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-100 sm:text-4xl">{title}</h2>
        {lead && <p className="mt-3 text-ink-300">{lead}</p>}
      </div>
      {action}
    </div>
  )
}
