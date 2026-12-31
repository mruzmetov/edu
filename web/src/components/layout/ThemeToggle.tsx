import { useTranslation } from 'react-i18next'
import { useTheme } from '../../lib/theme'
import { Icon } from '../icons/Icon'
import { cx } from '../ui'

/** Yorug' va qorong'i rejim o'rtasida almashtirish. Ikonka bosilganda qaysi rejimga o'tilishini ko'rsatadi (oy yoki quyosh) */
export function ThemeToggle({ className, withLabel = false }: { className?: string; withLabel?: boolean }) {
  const { t } = useTranslation()
  const [theme, setTheme] = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  const label = t(next === 'dark' ? 'theme.toDark' : 'theme.toLight')
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={withLabel ? undefined : label}
      title={withLabel ? undefined : label}
      className={cx(
        'flex items-center gap-3 rounded-full text-ink-300 transition hover:bg-emerald-50 hover:text-ink-100',
        withLabel ? 'w-full px-3 py-2.5 text-sm font-medium' : 'size-9 justify-center',
        className,
      )}
    >
      <Icon name={next === 'dark' ? 'moon' : 'sun'} className="size-[18px]" />
      {withLabel && label}
    </button>
  )
}
