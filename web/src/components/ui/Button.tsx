import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { cx } from './cx'

export type ButtonVariant = 'primary' | 'soft' | 'outline' | 'ghost' | 'danger' | 'light'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-brand-500 text-white shadow-md shadow-brand-500/25 hover:bg-brand-strong',
  soft: 'bg-brand-50 text-brand-700 hover:bg-brand-100',
  outline: 'border border-ink-100/15 bg-ink-900 text-ink-100 hover:border-brand-400 hover:text-brand-700',
  ghost: 'text-ink-300 hover:bg-ink-800 hover:text-ink-100',
  danger: 'border border-red-500/40 text-red-700 hover:bg-red-500/10',
  light: 'bg-white text-brand-deep hover:bg-[#f5f1fd]',
}
const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3.5 text-xs',
  md: 'h-10 gap-2 px-5 text-sm',
  lg: 'h-12 gap-2.5 px-6 text-sm',
}

export function buttonClass({ variant = 'primary', size = 'md', block = false }: { variant?: ButtonVariant; size?: ButtonSize; block?: boolean } = {}) {
  return cx(
    'inline-flex shrink-0 items-center justify-center rounded-full font-semibold whitespace-nowrap transition disabled:pointer-events-none disabled:opacity-50',
    VARIANTS[variant],
    SIZES[size],
    block && 'w-full',
  )
}

type Common = { variant?: ButtonVariant; size?: ButtonSize; block?: boolean; children?: ReactNode }

export function Button({ variant, size, block, className, type = 'button', ...p }: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} {...p} className={cx(buttonClass({ variant, size, block }), className)} />
}

/** Ichki sahifaga havola, tugma ko'rinishida */
export function ButtonLink({ variant, size, block, className, ...p }: Common & LinkProps) {
  return <Link {...p} className={cx(buttonClass({ variant, size, block }), className as string)} />
}

/** Tashqi havola, tugma ko'rinishida (yangi oynada ochiladi) */
export function ButtonAnchor({ variant, size, block, className, ...p }: Common & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a target="_blank" rel="noopener noreferrer" {...p} className={cx(buttonClass({ variant, size, block }), className)} />
}
