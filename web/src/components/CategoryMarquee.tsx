import { useTranslation } from 'react-i18next'

export function CategoryMarquee() {
  const { t } = useTranslation()
  const items = t('categories', { returnObjects: true }) as string[]
  const loop = [...items, ...items]
  return (
    <div className="overflow-hidden border-y border-white/5 bg-ink-900 py-4" aria-label={t('nav.directions')}>
      <ul className="animate-marquee flex w-max gap-14 pr-14">
        {loop.map((c, i) => (
          <li key={i} aria-hidden={i >= items.length} className="text-sm font-bold tracking-[0.18em] whitespace-nowrap text-ink-300 uppercase">
            {c}
          </li>
        ))}
      </ul>
    </div>
  )
}
