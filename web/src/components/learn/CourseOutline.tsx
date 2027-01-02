import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { loginState } from '../../lib/returnTo'
import { Icon } from '../icons/Icon'
import { labParts, type LabItem, type LessonPart } from '../public/LabStepList'
import { StateCircle, type LearnState } from './StateCircle'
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

const STATE_LABEL: Record<LearnState, string> = {
  done: 'learnUi.outline.stateDone',
  current: 'learnUi.outline.stateCurrent',
  open: 'learnUi.outline.stateOpen',
  locked: 'learnUi.outline.stateLocked',
}

const RAIL_KEY = 'edu.outlineRail'
const readRail = () => {
  try {
    return localStorage.getItem(RAIL_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Kurs yon paneli: darslar ro'yxati, har birining holati (tugallangan, jarayonda, yopiq) va ichidagi bo'limlar; bo'limlar ham ketma-ket ochiladi.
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
        'border-ink-700 lg:sticky lg:flex lg:shrink-0 lg:flex-col',
        docked ? 'border-b bg-ink-900 lg:top-16 lg:h-[calc(100dvh-4rem)] lg:border-r lg:border-b-0' : 'rounded-3xl border bg-ink-900 shadow-card lg:top-20 lg:max-h-[calc(100dvh-6rem)]',
        rail ? 'lg:w-[76px]' : 'lg:w-[340px]',
      )}
    >
      <div className={cx('p-4', rail && 'lg:p-3')}>
        <div className={cx('flex items-center gap-2', rail && 'lg:justify-center')}>
          <p className={cx('text-heading min-w-0 flex-1 font-serif text-lg font-bold', rail && 'lg:hidden')}>{t('learnUi.outline.title')}</p>
          {docked && (
            <Link
              to={`/kurslar/${course.slug}`}
              className={cx('inline-flex h-9 items-center gap-2 rounded-xl bg-ink-800 px-3.5 text-sm font-medium text-ink-300 transition hover:bg-emerald-50 hover:text-ink-100', rail && 'lg:hidden')}
            >
              <Icon name="arrowLeft" className="size-4" />
              {t('learnUi.outline.back')}
            </Link>
          )}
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
            className="hidden size-9 shrink-0 place-items-center rounded-xl text-ink-500 transition hover:bg-emerald-50 hover:text-ink-100 lg:grid"
          >
            <Icon name={rail ? 'chevronRight' : 'chevronLeft'} className="size-5" />
          </button>
        </div>
        <div className={cx(rail && 'lg:hidden')}>
          <p className="mt-1 truncate text-sm text-ink-500" title={course.title}>
            {course.title}
          </p>
          {signedIn && labs.length > 0 && (
            <>
              <ProgressBar value={(doneCount / labs.length) * 100} label={t('learnUi.outline.progress')} className="mt-2.5" />
              <p className="mt-1 text-xs text-ink-500 tabular-nums">{t('learnUi.outline.done', { done: doneCount, total: labs.length })}</p>
            </>
          )}
        </div>
      </div>

      <ol ref={list} className={cx('relative space-y-2 border-t border-ink-700 p-3 lg:block lg:min-h-0 lg:flex-1 lg:overflow-y-auto', !open && 'hidden')}>
        {labs.map((l, i) => {
          const active = l.id === currentId
          const shut = !!l.locked || !!l.waiting
          const parts = labParts(l, (k) => t(k))
          const expanded = !shut && parts.length > 0 && (toggled[l.id] ?? active)
          const wanted = params.get(PART_PARAM)
          // Kurs muallifi va adminga bo'limlar ham navbatsiz ochiq; mehmonda holat hisoblanmaydi
          const partShut = (p: LessonPart) => signedIn && !staff && p.locked
          const activePart = active ? (parts.find((p) => p.key === wanted && !partShut(p)) ?? parts[0])?.key : null
          const why = l.locked ? t('courses.lockedHint') : need ? t('learnUi.outline.waitingFor', { name: need.title }) : ''
          const to = signedIn ? `/lab/${l.id}` : '/kirish'
          const loginTo = signedIn ? undefined : loginState(`/lab/${l.id}`)
          const state: LearnState = signedIn && l.done ? 'done' : shut ? 'locked' : signedIn && (active || l === need) ? 'current' : 'open'
          const body = (
            <>
              <StateCircle state={state}>{i + 1}</StateCircle>
              <span className={cx('min-w-0 flex-1', rail && 'lg:sr-only')}>
                <span className="line-clamp-2 leading-snug">{l.title}</span>
                <span className="sr-only">. {t(STATE_LABEL[state])}</span>
                {l.locked && <span className="block text-[11px] text-ink-500">{t('courses.locked')}</span>}
                {l.preview && !data.access && <span className="block text-[11px] font-semibold text-emerald-800">{t('courses.freeLesson')}</span>}
                {l.draft && <span className="block text-[11px] text-ink-500">{t('courses.draftLesson')}</span>}
              </span>
            </>
          )
          const row = cx('flex min-w-0 flex-1 items-center gap-3 p-2.5 text-left text-sm', rail && 'lg:justify-center lg:p-1')
          return (
            <li
              key={l.id}
              data-current={active || undefined}
              className={cx('rounded-2xl border bg-ink-900 transition', active ? 'border-brand-300' : 'border-ink-700', !shut && !active && 'hover:border-brand-300', rail && 'lg:border-transparent')}
            >
              <div className="flex items-center">
                {shut ? (
                  <span className={cx(row, 'cursor-not-allowed text-ink-500')} title={`${l.title}: ${why}`}>
                    {body}
                  </span>
                ) : (
                  <Link to={to} state={loginTo} aria-current={active ? 'page' : undefined} title={rail ? l.title : undefined} className={cx(row, 'font-medium text-ink-100')}>
                    {body}
                  </Link>
                )}
                {!shut && parts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setToggled({ ...toggled, [l.id]: !expanded })}
                    aria-expanded={expanded}
                    aria-label={t('learnUi.outline.parts', { name: l.title })}
                    className={cx('mr-1 grid size-9 shrink-0 place-items-center rounded-xl text-ink-500 hover:text-brand-700', rail && 'lg:hidden')}
                  >
                    <Icon name="chevronDown" className={cx('size-5 transition-transform', expanded && 'rotate-180')} />
                  </button>
                )}
              </div>
              {expanded && (
                <ul className={cx('mx-2 space-y-1.5 border-t border-ink-700 py-2', rail && 'lg:hidden')}>
                  {parts.map((p, pi) => {
                    const on = p.key === activePart
                    const closed = partShut(p)
                    const ps: LearnState = signedIn && p.done ? 'done' : closed ? 'locked' : signedIn && (on || !staff) ? 'current' : 'open'
                    const cls = cx('flex items-center gap-3 rounded-xl px-2 py-2 text-[13px]', on || closed ? 'bg-ink-800' : 'transition hover:bg-emerald-50')
                    const inner = (
                      <>
                        <StateCircle state={ps} className="size-9">
                          {pi + 1}
                        </StateCircle>
                        <span className={cx('min-w-0 flex-1 leading-snug', on && 'font-medium', closed ? 'text-ink-500' : 'text-ink-100')}>
                          {t(`learnUi.outline.partNames.${p.key}`)}
                          <span className="sr-only">. {t(STATE_LABEL[ps])}</span>
                        </span>
                        <span className="shrink-0 text-right text-[11px] leading-relaxed text-ink-500">
                          <span className="flex items-center justify-end gap-1">
                            <Icon name={p.icon} className="size-3.5" />
                            {p.label}
                          </span>
                          {p.key === 'test' && <span className="block">{t('learnUi.outline.questions', { count: l.questionCount })}</span>}
                        </span>
                      </>
                    )
                    const block = closed ? parts.find((x) => !x.done && x.key !== 'test') : undefined
                    return (
                      <li key={p.key}>
                        {closed ? (
                          <span className={cx(cls, 'cursor-not-allowed')} title={t('learnUi.outline.partLocked', { name: block ? t(`learnUi.outline.partNames.${block.key}`) : '' })}>
                            {inner}
                          </span>
                        ) : (
                          <Link to={signedIn ? `/lab/${l.id}?${PART_PARAM}=${p.key}` : '/kirish'} state={loginTo} replace={active} aria-current={on ? 'step' : undefined} className={cls}>
                            {inner}
                          </Link>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </li>
          )
        })}
      </ol>

      <p className={cx('items-start gap-2 border-t border-ink-700 px-4 py-3 text-xs leading-relaxed text-ink-500', open ? 'flex' : 'hidden', rail ? 'lg:hidden' : 'lg:flex')}>
        <Icon name={staff ? 'shield' : 'lock'} className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
        {t(staff ? 'learnUi.outline.staffNote' : 'learnUi.outline.rule')}
      </p>
    </nav>
  )
}
