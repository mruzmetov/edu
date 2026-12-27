import type { ReactNode } from 'react'

/** Gradient fon ustidagi shaffof (oq chiziqli) tugma uchun klass */
export const ctaGhostClass =
  'inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full border border-white/40 px-6 text-sm font-semibold whitespace-nowrap text-white transition hover:bg-white/10'

/** Binafsha gradientli chaqiriq bloki (sahifa oxirida): sarlavha, matn va tugmalar */
export function CtaBand({ title, text, children }: { title: ReactNode; text?: ReactNode; children?: ReactNode }) {
  return (
    <section data-reveal="scale" className="bg-brand-gradient relative overflow-hidden rounded-[2rem] px-6 py-12 text-white shadow-pop sm:px-12 lg:py-14">
      <div className="pointer-events-none absolute -top-24 -right-16 size-80 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-28 left-1/4 size-72 rounded-full bg-rose-300/25 blur-3xl" />
      <div className="relative flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h2>
          {text && <p className="mt-3 text-base leading-relaxed text-white/80">{text}</p>}
        </div>
        {children && <div className="flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  )
}
