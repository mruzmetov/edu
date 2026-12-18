import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { directionHref } from '../../config/site'
import { Badge, cx } from '../ui'
import { Icon, type IconName } from '../icons/Icon'

export interface Direction {
  name: string
  href: string
  icon: IconName
  text: string
  highlight: boolean
}

/** Kategoriyalar tartibi uz/ru lug'atlarida bir xil, shuning uchun ikonka indeks bo'yicha tanlanadi */
const ICONS: IconName[] = ['monitor', 'globe', 'target', 'image', 'trend', 'chat', 'flask', 'grid', 'shield', 'award']

/** Yo'nalishlar ro'yxati: nom `categories` dan, qisqa tavsif `pub.directions.items` dan */
export function useDirections(): Direction[] {
  const { t } = useTranslation()
  const names = t('categories', { returnObjects: true }) as unknown
  const texts = t('pub.directions.items', { returnObjects: true }) as unknown
  if (!Array.isArray(names)) return []
  return (names as string[]).map((name, i) => {
    const href = directionHref(name)
    return {
      name,
      href,
      icon: ICONS[i % ICONS.length],
      text: Array.isArray(texts) ? String(texts[i] ?? '') : '',
      highlight: href === '/attestatsiya',
    }
  })
}

/** Yo'nalish kartochkasi. Attestatsiya binafsha gradient bilan ajratib ko'rsatiladi. */
export function DirectionCard({ direction: d, compact = false }: { direction: Direction; compact?: boolean }) {
  const { t } = useTranslation()
  return (
    <Link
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
      {!compact && (
        <span className={cx('mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold', d.highlight ? 'text-white' : 'text-brand-600')}>
          {d.highlight ? t('pub.directions.openAttestation') : t('pub.directions.openCourses')}
          <Icon name="arrowRight" className="size-4 transition group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      )}
    </Link>
  )
}
