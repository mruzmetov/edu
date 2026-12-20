import { useId } from 'react'

/** Daraja halqasi: markazda daraja raqami, aylana bo'ylab keyingi darajagacha jarayon (to'q binafsha fon uchun) */
export function LevelRing({ value, level, className = 'size-28' }: { value: number; level: number; className?: string }) {
  // url(#...) ichida maxsus belgilar bo'lmasligi uchun tozalanadi
  const gid = `lvl-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const r = 42
  const c = 2 * Math.PI * r
  const v = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0
  return (
    <svg viewBox="0 0 100 100" className={`${className} shrink-0`} aria-hidden="true">
      <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="8" className="text-white/15" />
      <circle
        cx="50"
        cy="50"
        r={r}
        fill="none"
        stroke={`url(#${gid})`}
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - v)}
        transform="rotate(-90 50 50)"
      />
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--color-sand-300)" />
          <stop offset="1" stopColor="var(--color-rose-300)" />
        </linearGradient>
      </defs>
      <text x="50" y="49" textAnchor="middle" className="fill-white text-[24px] font-extrabold">
        {level}
      </text>
      <text x="50" y="65" textAnchor="middle" className="fill-white/70 text-[9px] font-semibold tracking-widest uppercase">
        LVL
      </text>
    </svg>
  )
}
