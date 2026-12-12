import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { ApiError } from '../../lib/api'
import i18n from '../../i18n'

export const inputCls =
  'w-full rounded-xl border border-ink-100/10 bg-ink-950 px-3.5 py-2.5 text-sm text-ink-100 placeholder:text-ink-500 focus:border-brand-400 focus:outline-none'

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold tracking-wide text-ink-300 uppercase">{label}</span>
      <div className="mt-1.5">{children}</div>
      {hint && <span className="mt-1 block text-xs text-ink-500">{hint}</span>}
    </label>
  )
}

export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`${inputCls} ${p.className ?? ''}`} />
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={`${inputCls} ${p.className ?? ''}`} />
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={`${inputCls} ${p.className ?? ''}`} />

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-100">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-brand-500" />
      {label}
    </label>
  )
}

export function Button({ variant = 'primary', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const cls = {
    primary: 'bg-brand-500 text-white hover:bg-brand-400',
    ghost: 'border border-ink-100/15 text-ink-100 hover:border-brand-400',
    danger: 'border border-red-500/40 text-red-600 hover:bg-red-500/10',
  }[variant]
  return <button type="button" {...p} className={`rounded-full px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${cls} ${p.className ?? ''}`} />
}

export function StatusPill({ on, onLabel, offLabel }: { on: boolean; onLabel: string; offLabel: string }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${on ? 'bg-emerald-500/15 text-emerald-700' : 'bg-ink-100/5 text-ink-500'}`}>
      {on ? onLabel : offLabel}
    </span>
  )
}

export function errorMessage(e: unknown): string {
  const code = e instanceof ApiError ? e.code : 'unknown'
  const key = `errors.${code}`
  const msg = i18n.t(key)
  return msg === key ? i18n.t('errors.unknown') : msg
}
