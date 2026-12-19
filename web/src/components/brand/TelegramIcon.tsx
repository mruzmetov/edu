import { SOCIAL_LINKS, TELEGRAM_CHANNEL_URL, type SocialLink } from '../../config/site'
import { cx } from '../ui/cx'

export { TELEGRAM_CHANNEL_URL }

export function TelegramIcon({ className = 'size-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M21.94 4.3 18.7 19.6c-.24 1.08-.88 1.34-1.79.84l-4.94-3.64-2.38 2.3c-.26.26-.48.48-.99.48l.35-5.03 9.15-8.27c.4-.35-.09-.55-.62-.2L6.17 13.2 1.3 11.68c-1.06-.33-1.08-1.06.22-1.57L20.55 2.8c.88-.33 1.65.2 1.39 1.5Z"
      />
    </svg>
  )
}

function SocialIcon({ id, className }: { id: SocialLink['id']; className?: string }) {
  switch (id) {
    case 'telegram':
      return <TelegramIcon className={className} />
  }
}

/** Ijtimoiy tarmoq ikonkalari qatori (footer). Ranglar loyiha palitrasidan: binafsha, ko'k emas. */
export function SocialLinks({ label, t, onDark = false }: { label: string; t: (k: string) => string; onDark?: boolean }) {
  return (
    <ul className="flex items-center gap-2" aria-label={label}>
      {SOCIAL_LINKS.map((s) => (
        <li key={s.id}>
          <a
            href={s.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t(s.labelKey)}
            title={t(s.labelKey)}
            className={cx(
              'grid size-10 place-items-center rounded-full transition',
              onDark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-brand-500 text-white hover:bg-brand-strong',
            )}
          >
            <SocialIcon id={s.id} className="size-[18px] -translate-x-px" />
          </a>
        </li>
      ))}
    </ul>
  )
}
