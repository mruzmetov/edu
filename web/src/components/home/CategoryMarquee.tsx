import { useTranslation } from 'react-i18next'
import { useCatalog } from '../../lib/catalog'

/** Bosh sahifadagi aylanib turuvchi lenta: katalogdagi barcha yo'nalishlar */
export function CategoryMarquee() {
  const { t } = useTranslation()
  const cat = useCatalog()
  const items = cat.all.flatMap((g) => (g.directions.length ? g.directions.map((d) => d.label) : [g.label]))
  const loop = [...items, ...items]
  const dots = ['bg-rose-500', 'bg-sand-500', 'bg-brand-500', 'bg-lavender-500']
  return (
    <div className="overflow-hidden border-y border-ink-100/6 bg-ink-900/80 py-5" aria-label={t('nav.directions')}>
      <ul className="animate-marquee flex w-max gap-12 pr-12 hover:[animation-play-state:paused]">
        {loop.map((c, i) => (
          <li key={i} aria-hidden={i >= items.length} className="flex items-center gap-3 text-sm font-extrabold tracking-[0.18em] whitespace-nowrap text-ink-300 uppercase">
            <span className={`size-2 rounded-full ${dots[i % dots.length]}`} aria-hidden="true" />
            {c}
          </li>
        ))}
      </ul>
    </div>
  )
}
