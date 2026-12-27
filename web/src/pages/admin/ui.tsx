import { useCallback, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../lib/api'
import i18n from '../../i18n'
import { shortDate } from '../../lib/dates'
import { Button as UiButton, Badge, Card, Field, Skeleton, Textarea, cx } from '../../components/ui'
import { Icon, type IconName } from '../../components/icons/Icon'

// Forma elementlari endi umumiy UI to'plamida; admin sahifalari uchun shu yerdan ham olinadi
export { Field, Input, Textarea, Select, Toggle, inputCls } from '../../components/ui'

/** Admin tugmasi: eski nomlar (primary / ghost / danger) umumiy tugma variantlariga moslanadi */
export function Button({ variant = 'primary', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const map = { primary: 'primary', ghost: 'outline', danger: 'danger' } as const
  return <UiButton variant={map[variant]} {...p} />
}

/** Holat belgisi: nuqta + matn (nashr qilingan / qoralama, faol / nofaol) */
export function StatusPill({ on, onLabel, offLabel }: { on: boolean; onLabel: string; offLabel: string }) {
  return (
    <Badge tone={on ? 'success' : 'neutral'} className="normal-case tracking-normal">
      <span className={cx('size-1.5 rounded-full', on ? 'bg-emerald-500' : 'bg-ink-500')} aria-hidden="true" />
      {on ? onLabel : offLabel}
    </Badge>
  )
}

export function errorMessage(e: unknown): string {
  const code = e instanceof ApiError ? e.code : 'unknown'
  const key = `errors.${code}`
  const msg = i18n.t(key)
  return msg === key ? i18n.t('errors.unknown') : msg
}

/** Server xato bilan birga qaysi maydon noto'g'riligini aytgan bo'lsa (masalan invalid_url), o'sha maydon nomi */
export function errorField(e: unknown): string | null {
  return e instanceof ApiError && typeof e.data.field === 'string' ? e.data.field : null
}

/** Joriy til bo'yicha ixcham sana, Toshkent vaqti bilan (SQLite "YYYY-MM-DD HH:MM:SS" UTC qiymatlarini ham tushunadi) */
export function formatDate(value: string | null | undefined, withTime = true): string {
  return value ? shortDate(value, i18n.language, withTime) : '—'
}

export type ReviewState = 'published' | 'review' | 'returned' | 'draft'

/** Kurs yoki darsning tekshiruv holati: e'lon qilingan, tekshiruvda, qaytarilgan yoki qoralama */
export function reviewState(row: { is_published: number | boolean; review_status?: string | null }): ReviewState {
  if (row.is_published) return 'published'
  return row.review_status === 'review' ? 'review' : row.review_status === 'returned' ? 'returned' : 'draft'
}

const REVIEW_TONE = { published: 'success', review: 'amber', returned: 'rose', draft: 'neutral' } as const
const REVIEW_DOT = { published: 'bg-emerald-500', review: 'bg-sand-500', returned: 'bg-rose-500', draft: 'bg-ink-500' } as const

/** To'rt holatli belgi; qaytarilgan bo'lsa admin izohi ostida ko'rsatiladi */
export function ReviewPill({ state, note }: { state: ReviewState; note?: string | null }) {
  const { t } = useTranslation()
  return (
    <span className="inline-flex max-w-[11rem] flex-col items-start gap-1">
      <Badge tone={REVIEW_TONE[state]} className="normal-case tracking-normal whitespace-nowrap">
        <span className={cx('size-1.5 shrink-0 rounded-full', REVIEW_DOT[state])} aria-hidden="true" />
        {t(`adminUi.review.states.${state}`)}
      </Badge>
      {state === 'returned' && note && (
        <span className="line-clamp-2 text-xs leading-snug text-ink-300" title={note}>
          {note}
        </span>
      )}
    </span>
  )
}

/** Sahifalash: oldingi / keyingi va "2 / 5" ko'rsatkichi. Bitta sahifa bo'lsa chiqmaydi. */
export function Pager({ page, pages, onChange, busy }: { page: number; pages: number; onChange: (p: number) => void; busy?: boolean }) {
  const { t } = useTranslation()
  if (pages <= 1) return null
  return (
    <nav aria-label={t('adminUi.common.pagerLabel')} className="flex items-center justify-center gap-2">
      <UiButton size="sm" variant="outline" disabled={busy || page <= 1} onClick={() => onChange(page - 1)}>
        <Icon name="chevronLeft" className="size-4" />
        {t('adminUi.common.prevPage')}
      </UiButton>
      <span className="px-2 text-sm font-semibold text-ink-300 tabular-nums" aria-current="page">
        {t('adminUi.common.pageOf', { page, pages })}
      </span>
      <UiButton size="sm" variant="outline" disabled={busy || page >= pages} onClick={() => onChange(page + 1)}>
        {t('adminUi.common.nextPage')}
        <Icon name="chevronRight" className="size-4" />
      </UiButton>
    </nav>
  )
}

/** Faqat ikonkali tugma (aria-label majburiy) */
export function IconButton({ icon, label, tone = 'default', className, ...p }: { icon: IconName; label: string; tone?: 'default' | 'danger' } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...p}
      className={cx(
        'grid size-9 shrink-0 place-items-center rounded-full transition disabled:pointer-events-none disabled:opacity-40',
        tone === 'danger' ? 'text-ink-500 hover:bg-red-500/10 hover:text-red-700' : 'text-ink-500 hover:bg-brand-50 hover:text-brand-700',
        className,
      )}
    >
      <Icon name={icon} className="size-[18px]" />
    </button>
  )
}

/** Ikonkali havola uslubi (Link yoki <a> uchun) */
export const iconLinkCls = 'grid size-9 shrink-0 place-items-center rounded-full text-ink-500 transition hover:bg-brand-50 hover:text-brand-700'

/** Ro'yxat ustidagi asboblar paneli: qidiruv + saralash */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between', className)}>{children}</div>
}

/** Qidiruv maydoni (ikonka bilan) */
export function SearchField({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <div className="relative w-full sm:max-w-xs">
      <Icon name="search" className="pointer-events-none absolute inset-y-0 left-3.5 my-auto size-4 text-ink-500" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="h-10 w-full rounded-full border border-ink-100/12 bg-ink-900 pr-4 pl-10 text-sm text-ink-100 shadow-card transition focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 focus:outline-none"
      />
    </div>
  )
}

export interface ChipOption<T extends string> {
  value: T
  label: string
  count?: number
}

/** Segmentli saralash tugmalari (soni bilan) */
export function FilterChips<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: ChipOption<T>[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-full border border-ink-100/8 bg-ink-900 p-1 shadow-card">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cx(
              'inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition',
              active ? 'bg-brand-500 text-white shadow-sm shadow-brand-500/30' : 'text-ink-300 hover:bg-brand-50 hover:text-brand-700',
            )}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={cx('rounded-full px-1.5 text-[10px] font-bold tabular-nums', active ? 'bg-white/20 text-white' : 'bg-ink-800 text-ink-500')}>{o.count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Jadval/ro'yxat kartasi */
export function TableCard({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <Card padded={false} data-reveal="soft" className="overflow-hidden">
      {/* relative: jadval ichidagi sr-only (absolute) yozuvlar shu qutida qoladi, aks holda telefonda butun sahifani kengaytiradi */}
      <div className="relative overflow-x-auto">{children}</div>
      {footer && <div className="border-t border-ink-100/8 bg-ink-950/60 px-5 py-3 text-xs text-ink-500">{footer}</div>}
    </Card>
  )
}

export const thCls = 'px-5 py-3 text-left text-[11px] font-bold tracking-[0.08em] whitespace-nowrap text-ink-500 uppercase'
export const tdCls = 'px-5 py-3.5 align-middle'
export const theadCls = 'border-b border-ink-100/8 bg-ink-950/70'
export const trCls = 'transition hover:bg-brand-50/50'

/** Bosh harf yoki emoji tushirilgan kvadrat (avatar o'rnida) */
export function Initials({ text, tone = 'brand', className }: { text: string; tone?: 'brand' | 'lavender' | 'rose' | 'sand'; className?: string }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-700',
    lavender: 'bg-lavender-300/60 text-brand-800',
    rose: 'bg-rose-300/45 text-brand-900',
    sand: 'bg-sand-300/55 text-sand-700',
  }
  return (
    <span className={cx('grid size-10 shrink-0 place-items-center rounded-2xl text-sm font-bold uppercase', tones[tone], className)} aria-hidden="true">
      {text}
    </span>
  )
}

/** Ism bo'yicha barqaror rang tanlash */
export function toneFor(seed: string | number): 'brand' | 'lavender' | 'rose' | 'sand' {
  const tones = ['brand', 'lavender', 'rose', 'sand'] as const
  const s = String(seed)
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return tones[h % tones.length]
}

/** Ro'yxat yuklanayotgandagi skelet */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Card padded={false} className="divide-y divide-ink-100/6 overflow-hidden">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="size-10 rounded-2xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3 rounded-full" />
            <Skeleton className="h-3 w-1/5 rounded-full" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </Card>
  )
}

/** Tahrirlash formasidagi bo'lim kartasi */
export function FormSection({ id, icon, step, title, hint, action, children, className }: { id?: string; icon: IconName; step?: number; title: ReactNode; hint?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  const headingId = useId()
  return (
    <section id={id} aria-labelledby={headingId} data-reveal="soft" className={cx('scroll-mt-24 rounded-3xl border border-ink-100/8 bg-ink-900 p-5 shadow-card sm:p-6', className)}>
      <div className="mb-5 flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Icon name={icon} className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={headingId} className="text-base font-bold text-ink-100">
            {step !== undefined && <span className="mr-1.5 text-brand-600 tabular-nums">{step}.</span>}
            {title}
          </h2>
          {hint && <p className="mt-0.5 text-sm text-ink-500">{hint}</p>}
        </div>
        {action}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

/** Modal ichidagi kichik guruh sarlavhasi */
export function FieldGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4 rounded-2xl border border-ink-100/8 bg-ink-950/60 p-4">
      <legend className="px-1 text-[11px] font-bold tracking-[0.12em] text-brand-700 uppercase">{title}</legend>
      {children}
    </fieldset>
  )
}

/** Muloqot oynalari uchun umumiy qobiq: portal, fon, Escape, fokus tuzog'i, fokusni qaytarish, sahifa aylantirishini to'xtatish */
function DialogShell({
  role = 'dialog',
  labelledBy,
  describedBy,
  onClose,
  z = 'z-50',
  panelClass,
  children,
}: {
  role?: 'dialog' | 'alertdialog'
  labelledBy: string
  describedBy?: string
  onClose: () => void
  z?: string
  panelClass: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const first =
      panel.current?.querySelector<HTMLElement>('[data-autofocus]') ??
      panel.current?.querySelector<HTMLElement>('input:not([disabled]), select:not([disabled]), textarea:not([disabled])') ??
      panel.current?.querySelector<HTMLElement>('button')
    ;(first ?? panel.current)?.focus()
    return () => {
      document.body.style.overflow = prevOverflow
      if (prev && document.contains(prev)) prev.focus()
    }
  }, [])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab' || !panel.current) return
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'))
    if (items.length === 0) return
    const firstEl = items[0]
    const lastEl = items[items.length - 1]
    if (e.shiftKey && document.activeElement === firstEl) {
      e.preventDefault()
      lastEl.focus()
    } else if (!e.shiftKey && document.activeElement === lastEl) {
      e.preventDefault()
      firstEl.focus()
    }
  }

  return createPortal(
    <div className={cx('fixed inset-0 flex items-end justify-center p-0 sm:items-center sm:p-6', z)}>
      <button type="button" tabIndex={-1} aria-label={t('adminUi.common.close')} className="absolute inset-0 cursor-default bg-scrim/45 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panel}
        role={role}
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={cx('relative flex max-h-[100dvh] w-full flex-col overflow-hidden bg-ink-900 shadow-pop outline-none sm:max-h-[calc(100dvh-3rem)] sm:rounded-3xl', 'rounded-t-3xl', panelClass)}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** Tahrirlash oynasi: sarlavha, aylanadigan tana va yopishqoq pastki panel. onSubmit berilsa, ichki qism forma bo'ladi. */
export function Modal({
  title,
  subtitle,
  icon = 'edit',
  onClose,
  onSubmit,
  footer,
  children,
  size = 'md',
}: {
  title: ReactNode
  subtitle?: ReactNode
  icon?: IconName
  onClose: () => void
  onSubmit?: (e: FormEvent) => void
  footer?: ReactNode
  children: ReactNode
  size?: 'md' | 'lg'
}) {
  const { t } = useTranslation()
  const titleId = useId()
  const body = (
    <>
      <div className="flex items-start gap-3 border-b border-ink-100/8 px-5 py-4 sm:px-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Icon name={icon} className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="truncate text-lg font-bold text-ink-100">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 truncate text-sm text-ink-500">{subtitle}</p>}
        </div>
        <IconButton icon="close" label={t('adminUi.common.close')} onClick={onClose} />
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
      {footer && <div className="flex flex-wrap items-center gap-2 border-t border-ink-100/8 bg-ink-950/80 px-5 py-4 sm:px-6">{footer}</div>}
    </>
  )
  return (
    <DialogShell labelledBy={titleId} onClose={onClose} panelClass={size === 'lg' ? 'sm:max-w-3xl' : 'sm:max-w-xl'}>
      {onSubmit ? (
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          {body}
        </form>
      ) : (
        body
      )}
    </DialogShell>
  )
}

export interface ConfirmOptions {
  detail?: string
  confirmLabel?: string
  /** Standart: savat (o'chirish). Boshqa amallarda mos ikonka beriladi. */
  icon?: IconName
  /** danger = qizil (o'chirish, bloklash); brand = oddiy tasdiq */
  tone?: 'danger' | 'brand'
}

interface ConfirmRequest extends ConfirmOptions {
  message: string
  resolve: (ok: boolean) => void
}

/**
 * Izoh so'raydigan oyna (kurs yoki darsni qaytarish, sertifikatni bekor qilish).
 * Foydalanish: const { ask, dialog } = useNotePrompt(); const note = await ask({ title, ... }); null = bekor qilindi.
 */
export function useNotePrompt() {
  const [req, setReq] = useState<(NoteOptions & { resolve: (note: string | null) => void }) | null>(null)
  const ask = useCallback((opts: NoteOptions) => new Promise<string | null>((resolve) => setReq({ ...opts, resolve })), [])
  const finish = (note: string | null) => {
    req?.resolve(note)
    setReq(null)
  }
  const dialog = req ? <NoteDialog {...req} onAnswer={finish} /> : null
  return { ask, dialog }
}

interface NoteOptions {
  title: string
  subtitle?: string
  label: string
  hint?: string
  confirmLabel: string
  /** Izohsiz yuborib bo'lmaydi */
  required?: boolean
  icon?: IconName
}

function NoteDialog({ title, subtitle, label, hint, confirmLabel, required, icon = 'chat', onAnswer }: NoteOptions & { onAnswer: (note: string | null) => void }) {
  const { t } = useTranslation()
  const [note, setNote] = useState('')
  return (
    <Modal
      icon={icon}
      title={title}
      subtitle={subtitle}
      onClose={() => onAnswer(null)}
      onSubmit={(e) => {
        e.preventDefault()
        if (!required || note.trim()) onAnswer(note.trim())
      }}
      footer={
        <div className="ml-auto flex gap-2">
          <UiButton variant="outline" onClick={() => onAnswer(null)}>
            {t('admin.cancel')}
          </UiButton>
          <UiButton type="submit" disabled={required && !note.trim()}>
            <Icon name={icon} className="size-4" />
            {confirmLabel}
          </UiButton>
        </div>
      }
    >
      <Field label={label} hint={hint}>
        <Textarea rows={4} maxLength={600} required={required} autoFocus value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </Modal>
  )
}

/**
 * window.confirm o'rniga tasdiqlash oynasi. Ma'no o'sha: "Ha" bosilmaguncha amal bajarilmaydi.
 * Foydalanish: const { confirm, dialog } = useConfirm(); ... if (!(await confirm(t('admin.confirmDelete')))) return
 * `dialog` ni sahifa ildiziga (Modal ichiga emas) joylang.
 */
export function useConfirm() {
  const [req, setReq] = useState<ConfirmRequest | null>(null)
  const confirm = useCallback(
    (message: string, opts?: ConfirmOptions) => new Promise<boolean>((resolve) => setReq({ message, ...opts, resolve })),
    [],
  )
  const finish = (ok: boolean) => {
    req?.resolve(ok)
    setReq(null)
  }
  const dialog = req ? <ConfirmDialog message={req.message} detail={req.detail} confirmLabel={req.confirmLabel} icon={req.icon} tone={req.tone} onAnswer={finish} /> : null
  return { confirm, dialog }
}

function ConfirmDialog({ message, detail, confirmLabel, icon = 'trash', tone = 'danger', onAnswer }: ConfirmOptions & { message: string; onAnswer: (ok: boolean) => void }) {
  const { t } = useTranslation()
  const titleId = useId()
  const descId = useId()
  return (
    <DialogShell role="alertdialog" labelledBy={titleId} describedBy={descId} onClose={() => onAnswer(false)} z="z-[60]" panelClass="sm:max-w-md">
      <div className="p-6">
        <span className={cx('grid size-12 place-items-center rounded-2xl', tone === 'danger' ? 'bg-red-500/10 text-red-700' : 'bg-brand-50 text-brand-600')}>
          <Icon name={icon} className="size-6" />
        </span>
        <h2 id={titleId} className="mt-4 text-lg font-bold text-ink-100">
          {message}
        </h2>
        <p id={descId} className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-ink-500">
          {detail ?? t('adminUi.common.confirmHint')}
        </p>
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t border-ink-100/8 bg-ink-950/80 px-6 py-4">
        <UiButton variant="outline" data-autofocus onClick={() => onAnswer(false)}>
          {t('admin.cancel')}
        </UiButton>
        <UiButton variant={tone === 'danger' ? 'danger' : 'primary'} className={tone === 'danger' ? 'bg-red-500/10' : undefined} onClick={() => onAnswer(true)}>
          <Icon name={icon} className="size-4" />
          {confirmLabel ?? t('admin.delete')}
        </UiButton>
      </div>
    </DialogShell>
  )
}

/** Qatordagi ma'lumot sonini ko'rsatuvchi pastki matn */
export function useCountLabel() {
  const { t } = useTranslation()
  return (shown: number, total: number) => (shown === total ? t('adminUi.common.total', { count: total }) : t('adminUi.common.shown', { shown, total }))
}

/** Matnni qidiruv uchun normallashtirish */
export const norm = (s: string | null | undefined) => (s ?? '').toLocaleLowerCase().trim()
