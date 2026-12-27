import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useCatalog } from '../../lib/catalog'
import { Badge, cx } from '../ui'
import { Icon, type IconName } from '../icons/Icon'

export interface Direction {
  id: string
  name: string
  href: string
  icon: IconName
  text: string
  highlight: boolean
  /** Bo'lim ichidagi yo'nalishlar (Yo'nalishlar sahifasida ko'rsatiladi) */
  subs: { id: string; label: string; href: string }[]
}

/** Katalog bo'limlari kartochka uchun: avval fanlar, keyin maqsad bo'limlari (Attestatsiya ajratib ko'rsatiladi) */
export function useDirections(): Direction[] {
  const cat = useCatalog()
  return cat.all.map((g) => ({
    id: g.id,
    name: g.label,
    href: g.href,
    icon: g.icon,
    text: g.text,
    highlight: g.href === '/attestatsiya',
    subs: g.directions,
  }))
}

/** Yo'nalish kartochkasi. Attestatsiya binafsha gradient bilan ajratib ko'rsatiladi. */
export function DirectionCard({ direction: d, compact = false, showSubs = false }: { direction: Direction; compact?: boolean; showSubs?: boolean }) {
  const { t } = useTranslation()
  return (
    <Link
      data-reveal
      to={d.href}
      className={cx(
        'group relative flex h-full flex-col rounded-3xl border transition motion-reduce:transition-none',
        compact ? 'p-4' : 'p-6',
        d.highlight
          ? 'bg-brand-gradient border-transparent text-white shadow-pop hover:brightness-110'
          : 'border-ink-100/8 bg-ink-900 shadow-card hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-pop motion-reduce:hover:translate-y-0',
      )}
    >
      <span
        className={cx(
          'grid place-items-center rounded-2xl',
          compact ? 'size-10' : 'size-12',
          d.highlight ? 'bg-white/15 text-white' : 'bg-brand-50 text-brand-600 group-hover:bg-brand-500 group-hover:text-white',
        )}
      >
        <Icon name={d.icon} className={compact ? 'size-5' : 'size-6'} />
      </span>
      {d.highlight && !compact && (
        <Badge tone="onDark" className="absolute top-6 right-6">
          {t('pub.directions.highlight')}
        </Badge>
      )}
      <h3 className={cx('font-bold', compact ? 'mt-3 text-sm' : 'mt-5 text-lg', d.highlight ? 'text-white' : 'text-ink-100 group-hover:text-brand-700')}>
        {d.name}
      </h3>
      {!compact && d.text && <p className={cx('mt-1.5 text-sm leading-relaxed', d.highlight ? 'text-white/80' : 'text-ink-500')}>{d.text}</p>}
      {!compact && showSubs && d.subs.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-1.5">
          {d.subs.map((x) => (
            <li key={x.id} className={cx('rounded-full px-2.5 py-1 text-xs font-semibold', d.highlight ? 'bg-white/15 text-white' : 'bg-brand-50 text-brand-700')}>{x.label}</li>
          ))}
        </ul>
      )}
      {!compact && (
        <span className={cx('mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold', d.highlight ? 'text-white' : 'text-brand-600')}>
          {d.highlight ? t('pub.directions.openAttestation') : t('pub.directions.openCourses')}
          <Icon name="arrowRight" className="size-4 transition group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      )}
    </Link>
  )
}
