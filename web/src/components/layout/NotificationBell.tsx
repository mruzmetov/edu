import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { apiGet, apiPost } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { dayTime } from '../../lib/dates'
import { Icon, type IconName } from '../icons/Icon'
import { cx } from '../ui'
import { useDismiss } from './useDismiss'

type Kind =
  | 'event'
  | 'deadline'
  | 'new_lab'
  | 'certificate'
  | 'course_approved'
  | 'new_students'
  | 'courses_pending'
  | 'labs_pending'
  | 'course_returned'
  | 'lab_returned'
  | 'lab_approved'
  | 'announcement'
  | 'continue'
  | 'certificate_ready'
  | 'chat_waiting'

interface Item {
  id: string
  kind: Kind
  title: string
  course?: string
  /** E'lon matni (to'liq ko'rsatiladi) */
  body?: string
  count?: number
  when?: string
  allDay?: boolean
  at: string
  href: string
  unread: boolean
}

interface Feed {
  items: Item[]
  unread: number
}

const ICONS: Record<Kind, IconName> = {
  event: 'calendar',
  deadline: 'clock',
  new_lab: 'flask',
  certificate: 'award',
  course_approved: 'checkCircle',
  new_students: 'users',
  courses_pending: 'layers',
  labs_pending: 'flask',
  course_returned: 'edit',
  lab_returned: 'edit',
  lab_approved: 'checkCircle',
  announcement: 'megaphone',
  continue: 'play',
  certificate_ready: 'award',
  chat_waiting: 'chat',
}

/** Ro'yxat shu oraliqda o'zi yangilanadi (sahifa ochiq turganda) */
const REFRESH_MS = 5 * 60_000

/**
 * Header'dagi qo'ng'iroqcha: yaqin tadbirlar, muddatlar, yangi darslar, sertifikatlar, tavsiyalar,
 * admin e'lonlari va rolga xos xabarlar.
 * Ro'yxat serverda mavjud ma'lumotdan yig'iladi (/api/notifications); ochilganda hammasi o'qilgan deb belgilanadi.
 */
export function NotificationBell() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [feed, setFeed] = useState<Feed | null>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  useDismiss(wrap, open, close, btn)
  const { pathname } = useLocation()
  useEffect(close, [pathname, close])

  const lang = i18n.language
  const userId = user?.id
  const load = useCallback(
    () =>
      apiGet<Feed>(`/notifications?lang=${lang}`)
        .then((f) => {
          setFeed(f)
          return f
        })
        .catch(() => null), // qo'ng'iroqcha yordamchi narsa: xato sahifani buzmasin
    [lang],
  )

  useEffect(() => {
    if (!userId) return
    void load()
    const timer = setInterval(() => void load(), REFRESH_MS)
    return () => clearInterval(timer)
  }, [userId, load])

  if (!user) return null

  const toggle = async () => {
    if (open) return setOpen(false)
    setOpen(true)
    const fresh = await load()
    if (fresh && fresh.unread > 0) {
      // Belgilar shu ochilishda ko'rinib turadi, hisoblagich esa darhol nolga tushadi
      setFeed({ ...fresh, unread: 0 })
      void apiPost('/notifications/seen').catch(() => {})
    }
  }

  const unread = feed?.unread ?? 0
  const label = unread > 0 ? t('notif.openUnread', { count: unread }) : t('notif.title')

  /** Ikkinchi qator: qachon bo'lishi yoki nechta ekani */
  const detail = (n: Item): string | null => {
    if (n.kind === 'new_students') return t('notif.text.new_students', { count: n.count ?? 0 })
    if (n.kind === 'courses_pending') return t('notif.text.courses_pending', { count: n.count ?? 0 })
    if (n.kind === 'labs_pending') return t('notif.text.labs_pending', { count: n.count ?? 0 })
    // Qaytarilgan kurs yoki dars: admin izohi
    if (n.kind === 'course_returned' || n.kind === 'lab_returned') return n.body ?? n.course ?? null
    if (n.kind === 'chat_waiting') return t('notif.text.chat_waiting', { count: n.count ?? 0 })
    if (n.kind === 'certificate_ready') return t('notif.text.certificate_ready')
    const parts = [n.course, n.when ? dayTime(n.when, lang, n.allDay) : null].filter(Boolean)
    return parts.length ? parts.join(' · ') : null
  }

  return (
    <div ref={wrap} className="relative">
      <button
        ref={btn}
        type="button"
        aria-expanded={open}
        aria-controls="notif-panel"
        aria-label={label}
        title={label}
        onClick={() => void toggle()}
        className="relative grid size-9 place-items-center rounded-full text-ink-300 transition hover:bg-emerald-50 hover:text-ink-100"
      >
        <Icon name="bell" className="size-[18px]" />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose-700 px-1 text-[10px] leading-none font-bold text-white ring-2 ring-ink-950">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notif-panel"
          role="region"
          aria-label={t('notif.title')}
          className="animate-pop fixed inset-x-3 top-[4.25rem] z-50 rounded-3xl border border-ink-700 bg-ink-900 shadow-pop sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-[22rem]"
        >
          <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
            <h2 className="text-sm font-bold text-ink-100">{t('notif.title')}</h2>
            <Link to="/kalendar" className="text-xs font-semibold text-brand-700 hover:underline">
              {t('nav.calendar')}
            </Link>
          </div>
          {!feed ? (
            <p className="px-5 pb-5 text-sm text-ink-500">…</p>
          ) : feed.items.length === 0 ? (
            <div className="px-5 pb-6 text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                <Icon name="bell" className="size-5" />
              </span>
              <p className="mt-3 text-sm font-semibold text-ink-100">{t('notif.empty')}</p>
              <p className="mt-1 text-xs text-ink-500">{t('notif.emptyText')}</p>
            </div>
          ) : (
            <ul className="max-h-[min(26rem,70vh)] overflow-y-auto px-2 pb-2">
              {feed.items.map((n) => {
                const sub = detail(n)
                const rowCls = cx('flex items-start gap-3 rounded-2xl px-3 py-2.5', n.unread && 'bg-ink-950')
                const mark = n.unread && (
                  <span className="mt-2 size-2 shrink-0 rounded-full bg-rose-700">
                    <span className="sr-only">{t('notif.unreadMark')}</span>
                  </span>
                )
                // E'lon havola emas: sarlavha va matni to'liq o'qiladi
                if (n.kind === 'announcement')
                  return (
                    <li key={n.id} className={rowCls}>
                      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-sand-300/45 text-sand-700">
                        <Icon name="megaphone" className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] font-bold tracking-wide text-teal-700 uppercase">{t('notif.kinds.announcement')}</span>
                        <span className="block text-sm font-semibold text-ink-100">{n.title}</span>
                        {n.body && <span className="mt-0.5 block text-xs leading-relaxed whitespace-pre-line text-ink-300">{n.body}</span>}
                      </span>
                      {mark}
                    </li>
                  )
                return (
                  <li key={n.id}>
                    <Link to={n.href} className={cx(rowCls, 'transition hover:bg-emerald-50')}>
                      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                        <Icon name={ICONS[n.kind]} className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] font-bold tracking-wide text-teal-700 uppercase">{t(`notif.kinds.${n.kind}`)}</span>
                        {n.title && <span className="block truncate text-sm font-semibold text-ink-100">{n.title}</span>}
                        {sub && <span className={cx('block text-xs text-ink-500', n.kind === 'course_returned' || n.kind === 'lab_returned' ? 'line-clamp-3' : 'truncate')}>{sub}</span>}
                      </span>
                      {mark}
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
