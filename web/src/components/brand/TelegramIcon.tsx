export const TELEGRAM_CHANNEL_URL = 'https://t.me/trymerge1'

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

/** Telegram kanalimizga yo'naltiruvchi dumaloq ikonka (matnsiz) */
export function TelegramChannelLink({ label }: { label: string }) {
  return (
    <a
      href={TELEGRAM_CHANNEL_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="grid size-8 shrink-0 place-items-center rounded-full bg-[#229ED9] text-white transition hover:bg-[#1c8bc0]"
    >
      <TelegramIcon className="size-4 -translate-x-px" />
    </a>
  )
}
