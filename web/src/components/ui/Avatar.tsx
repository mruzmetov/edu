import { useEffect, useState } from 'react'
import { cx } from './cx'

/**
 * Foydalanuvchi rasmi: Telegram profil rasmi bo'lsa o'sha, bo'lmasa (yoki yuklanmasa) ismining bosh harfi.
 * O'lcham va shrift className orqali beriladi (masalan "size-8 text-xs").
 */
export function Avatar({ name, src, shape = 'circle', className }: { name: string; src?: string | null; shape?: 'circle' | 'rounded'; className?: string }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  const radius = shape === 'circle' ? 'rounded-full' : 'rounded-2xl'
  if (src && !failed) return <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} className={cx('shrink-0 bg-ink-800 object-cover', radius, className)} />
  return (
    <span aria-hidden="true" className={cx('grid shrink-0 place-items-center bg-emerald-50 font-bold text-emerald-800', radius, className)}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  )
}
