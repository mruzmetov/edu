import { cx } from '../ui'

/** Zaif harflar: harf, aniqlik chizig'i va foiz */
export function WeakLetters({ items, lang, className }: { items: { letter: string; accuracy: number }[]; lang?: string; className?: string }) {
  return (
    <ul lang={lang} className={cx('space-y-2', className)}>
      {items.map((w) => (
        <li key={w.letter} className="flex items-center gap-3 text-sm">
          <b className="grid size-8 shrink-0 place-items-center rounded-lg bg-sand-300/50 text-ink-100">{w.letter.toUpperCase()}</b>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-ink-800" aria-hidden="true">
            <span className="block h-full rounded-full bg-sand-500" style={{ width: `${w.accuracy}%` }} />
          </span>
          <span className="w-10 text-right font-semibold text-ink-300 tabular-nums">{w.accuracy}%</span>
        </li>
      ))}
    </ul>
  )
}
