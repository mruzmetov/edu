import type { HTMLAttributes } from 'react'
import { cx } from './cx'

/** Sahifa kengligi va yon bo'shliqlari (barcha ommaviy sahifalar uchun bir xil) */
export function Container({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div {...p} className={cx('mx-auto w-full max-w-7xl px-5 lg:px-8', className)} />
}
