import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { loginState } from '../../lib/returnTo'
import { Icon } from '../icons/Icon'
import { labParts, type LabItem } from '../public/LabStepList'
import { ProgressBar, cx } from '../ui'

export interface CourseDetail {
  course: { id: number; slug: string; title: string; description: string | null; category: string; price: number }
  enrolled: boolean
  /** Pullik kursda: kirish ochilganmi (bepul kursda doim true) */
  access: boolean
  /** Admin yoki kurs muallifi: ketma-ketlik qulfi unga qo'llanmaydi */
  staff: boolean
  /** 'draft': e'lon qilinmagan (admin va muallif ko'radi); 'archived': saytdan olingan, yozilganlarga ochiq */
  state: 'published' | 'draft' | 'archived'
  labs: LabItem[]
}

/** Dars bo'limi manzilda saqlanadi: /lab/12?bolim=test (yon paneldan to'g'ri bo'limga o'tish uchun) */
export const PART_PARAM = 'bolim'

const RAIL_KEY = 'edu.outlineRail'
const readRail = () => {
  try {
    return localStorage.getItem(RAIL_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Kurs yon paneli: darslar ro'yxati, har birining holati (o'tilgan, ochiq, yopiq) va ichidagi bo'limlar.
 * docked: dars sahifasida kabinet sidebar'i kabi chap chetga yopishib, butun balandlikda turadi; kurs sahifasida kartochka. Katta ekranda ikonkali tor ustunga yig'iladi, telefonda ochiladigan ro'yxat bo'ladi.
 */
export function CourseOutline({ data, currentId, signedIn, docked = false }: { data: CourseDetail; currentId?: number; signedIn: boolean; docked?: boolean }) {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const [rail, setRail] = useState(readRail)
  const [open, setOpen] = useState(false)
  const [toggled, setToggled] = useState<Record<number, boolean>>({})
  const list = useRef<HTMLOListElement>(null)
  const { course, labs, staff } = data
  const doneCount = labs.filter((l) => l.done).length
  const need = labs.find((l) => !l.done)

  // Uzun kursda joriy dars ro'yxat ichida ko'rinib turadi (sahifaning o'zi siljimaydi)
  useEffect(() => {
    setOpen(false)
    const box = list.current
    const el = box?.querySelector<HTMLElement>('[data-current]')
    if (box && el) box.scrollTop = el.offsetTop - box.clientHeight / 3
  }, [currentId, rail])

  const toggleRail = () => {
    setRail(!rail)
    try {
      localStorage.setItem(RAIL_KEY, rail ? '0' : '1')
    } catch {
      // Brauzer xotirasi yopiq bo'lsa holat faqat shu sahifada saqlanadi
    }
  }

  return (
    <nav
      aria-label={t('learnUi.outline.label')}
      className={cx(
        'border-ink-100/8 lg:sticky lg:flex lg:shrink-0 lg:flex-col',
        docked
          ? 'border-b bg-ink-900/80 backdrop-blur lg:top-16 lg:h-[calc(100dvh-4rem)] lg:border-r lg:border-b-0'
          : 'rounded-3xl border bg-ink-900 shadow-card lg:top-20 lg:max-h-[calc(100dvh-6rem)]',
        rail ? 'lg:w-[68px]' : 'lg:w-[300px]',
      )}
    >
      <div className={cx('flex items-center gap-3 p-4', rail && 'lg:justify-center lg:p-3')}>
        <div className={cx('min-w-0 flex-1', rail && 'lg:hidden')}>
          <p className="text-[11px] font-bold tracking-[0.14em] text-brand-600 uppercase">{t('learnUi.outline.label')}</p>
          <Link to={`/kurslar/${course.slug}`} className="mt-0.5 block truncate text-sm font-bold text-ink-100 hover:text-brand-700" title={course.title}>
            {course.title}
          </Link>
          {signedIn && labs.length > 0 && (
            <>
              <p className="mt-2 text-xs text-ink-500 tabular-nums">{t('learnUi.outline.done', { done: doneCount, total: labs.length })}</p>
              <ProgressBar value={(doneCount / labs.length) * 100} label={t('learnUi.outline.progress')} className="mt-1.5" />
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={t(open ? 'learnUi.outline.hide' : 'learnUi.outline.show')}
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink-800 text-ink-300 transition hover:text-brand-700 lg:hidden"
        >
          <Icon name="chevronDown" className={cx('size-5 transition-transform', open && 'rotate-180')} />
        </button>
        <button
          type="button"
          onClick={toggleRail}
          aria-expanded={!rail}
          aria-label={t(rail ? 'learnUi.outline.expand' : 'learnUi.outline.collapse')}
          title={t(rail ? 'learnUi.outline.expand' : 'learnUi.outline.collapse')}
          className="hidden size-9 shrink-0 place-items-center self-start rounded-xl text-ink-500 transition hover:bg-ink-800 hover:text-brand-700 lg:grid"
        >
          <Icon name={rail ? 'chevronRight' : 'chevronLeft'} className="size-5" />
        </button>
      </div>

      <ol ref={list} className={cx('relative space-y-0.5 border-t border-ink-100/8 p-2 lg:block lg:min-h-0 lg:flex-1 lg:overflow-y-auto', !open && 'hidden')}>
        {labs.map((l, i) => {
          const active = l.id === currentId
          const shut = !!l.locked || !!l.waiting
          const parts = labParts(l, (k) => t(k))
          const expanded = !shut && parts.length > 0 && (toggled[l.id] ?? active)
          const wanted = params.get(PART_PARAM)
          const activePart = active ? (parts.some((p) => p.key === wanted) ? wanted : parts[0]?.key) : null
          const why = l.locked ? t('courses.lockedHint') : need ? t('learnUi.outline.waitingFor', { name: need.title }) : ''
          const to = signedIn ? `/lab/${l.id}` : '/kirish'
          const state = signedIn ? undefined : loginState(`/lab/${l.id}`)
          const status = l.done ? t('learnUi.outline.stateDone') : shut ? t('learnUi.outline.stateLocked') : t('learnUi.outline.stateOpen')
          const body = (
            <>
              <span
                className={cx(
                  'grid size-8 shrink-0 place-items-center rounded-xl text-xs font-bold tabular-nums',
                  l.done ? 'bg-emerald-500/15 text-emerald-700' : shut ? 'bg-ink-800 text-ink-500' : active ? 'bg-brand-500 text-white' : 'bg-brand-50 text-brand-700',
                )}
              >
                {l.done ? <Icon name="check" className="size-4" strokeWidth={2.6} /> : shut ? <Icon name="lock" className="size-4" /> : i + 1}
              </span>
              <span className={cx('min-w-0 flex-1', rail && 'lg:sr-only')}>
                <span className="line-clamp-2 leading-snug">{l.title}</span>
                <span className="sr-only">. {status}</span>
                {l.locked && <span className="block text-[11px] font-medium text-ink-500">{t('courses.locked')}</span>}
              </span>
            </>
          )
          const row = cx('flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl px-2 py-1.5 text-left text-sm', rail && 'lg:justify-center lg:px-0')
          return (
            <li key={l.id} data-current={active || undefined}>
              <div className={cx('flex items-center rounded-2xl transition', active ? 'bg-brand-50' : !shut && 'hover:bg-ink-800')}>
                {shut ? (
                  <span className={cx(row, 'cursor-not-allowed text-ink-500')} title={`${l.title}: ${why}`}>
                    {body}
                  </span>
                ) : (
                  <Link to={to} state={state} aria-current={active ? 'page' : undefined} title={rail ? l.title : undefined} className={cx(row, 'font-semibold', active ? 'text-brand-700' : 'text-ink-100')}>
                    {body}
                  </Link>
                )}
                {!shut && parts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setToggled({ ...toggled, [l.id]: !expanded })}
                    aria-expanded={expanded}
                    aria-label={t('learnUi.outline.parts', { name: l.title })}
                    className={cx('grid size-9 shrink-0 place-items-center rounded-xl text-ink-500 hover:text-brand-700', rail && 'lg:hidden')}
                  >
                    <Icon name="chevronDown" className={cx('size-4 transition-transform', expanded && 'rotate-180')} />
                  </button>
                )}
              </div>
              {expanded && (
                <ul className={cx('my-1 ml-6 space-y-0.5 border-l border-ink-100/10 pl-2', rail && 'lg:hidden')}>
                  {parts.map((p) => {
                    const on = p.key === activePart
                    return (
                      <li key={p.key}>
                        <Link
                          to={signedIn ? `/lab/${l.id}?${PART_PARAM}=${p.key}` : '/kirish'}
                          state={state}
                          replace={active}
                          aria-current={on ? 'step' : undefined}
                          className={cx('flex items-center gap-2 rounded-xl px-2.5 py-2 text-[13px] transition', on ? 'bg-brand-50 font-semibold text-brand-700' : 'text-ink-300 hover:bg-ink-800 hover:text-ink-100')}
                        >
                          <Icon name={p.icon} className="size-4 shrink-0" />
                          <span className="min-w-0 flex-1 truncate">{p.label}</span>
                          {signedIn && p.done && (
                            <>
                              <Icon name="checkCircle" className="size-4 shrink-0 text-emerald-700" />
                              <span className="sr-only">{t('learnUi.outline.stateDone')}</span>
                            </>
                          )}
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ol>

      <p className={cx('items-start gap-2 border-t border-ink-100/8 px-4 py-3 text-xs leading-relaxed text-ink-500', open ? 'flex' : 'hidden', rail ? 'lg:hidden' : 'lg:flex')}>
        <Icon name={staff ? 'shield' : 'lock'} className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
        {t(staff ? 'learnUi.outline.staffNote' : 'learnUi.outline.rule')}
      </p>
    </nav>
  )
}
