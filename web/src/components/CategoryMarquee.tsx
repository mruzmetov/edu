import { useTranslation } from 'react-i18next'

export function CategoryMarquee() {
  const { t } = useTranslation()
  const items = t('categories', { returnObjects: true }) as string[]
  const loop = [...items, ...items]
  const dots = ['bg-lavender-500', 'bg-lavender-500', 'bg-lavender-500', 'bg-lavender-500']
  return (
    <div className="overflow-hidden border-y border-ink-100/5 bg-ink-900 py-4" aria-label={t('nav.directions')}>
      <ul className="animate-marquee flex w-max gap-14 pr-14">
        {loop.map((c, i) => (
          <li key={i} aria-hidden={i >= items.length} className="flex items-center gap-3 text-sm font-bold tracking-[0.18em] whitespace-nowrap text-ink-300 uppercase">
            <span className={`size-2 rounded-full ${dots[i % dots.length]}`} aria-hidden="true" />
            {c}
          </li>
        ))}
      </ul>
    </div>
  )
}
