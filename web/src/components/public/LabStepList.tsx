import { useTranslation } from 'react-i18next'
import { ButtonLink, cx } from '../ui'
import { Icon, type IconName } from '../icons/Icon'

export interface LabItem {
  id: number
  title: string
  summary: string | null
  hasVideo: boolean
  hasSlides: boolean
  questionCount: number
  progress: { video: boolean; slides: boolean; test: boolean; bestScore: number | null }
}

interface Part {
  key: string
  icon: IconName
  label: string
  done: boolean
}

/** Laboratoriyaning tarkibiy qismlari (video, prezentatsiya, test) va ularning holati */
export function labParts(l: LabItem, t: (k: string) => string): Part[] {
  const parts: Part[] = []
  if (l.hasVideo) parts.push({ key: 'video', icon: 'play', label: t('lab.tabs.video'), done: l.progress.video })
  if (l.hasSlides) parts.push({ key: 'slides', icon: 'slides', label: t('lab.tabs.slides'), done: l.progress.slides })
  if (l.questionCount > 0)
    parts.push({
      key: 'test',
      icon: 'test',
      label: `${t('lab.tabs.test')}${l.progress.bestScore !== null ? ` ${l.progress.bestScore}%` : ''}`,
      done: l.progress.test,
    })
  return parts
}

/**
 * Laboratoriyalar ro'yxati raqamlangan qadamlar ko'rinishida.
 * Kirgan foydalanuvchi uchun har bir qism holati ko'rsatiladi; "Ochish" kirmagan bo'lsa /kirish ga olib boradi.
 */
export function LabStepList({ labs, signedIn }: { labs: LabItem[]; signedIn: boolean }) {
  const { t } = useTranslation()
  return (
    <ol className="space-y-3">
      {labs.map((l, i) => {
        const parts = labParts(l, (k) => t(k))
        const complete = signedIn && parts.length > 0 && parts.every((p) => p.done)
        return (
          <li
            key={l.id}
            className="flex flex-col gap-4 rounded-3xl border border-ink-100/8 bg-ink-900 p-5 shadow-card transition hover:border-brand-200 sm:flex-row sm:items-center"
          >
            <span
              className={cx(
                'grid size-12 shrink-0 place-items-center rounded-2xl text-base font-extrabold',
                complete ? 'bg-emerald-500/12 text-emerald-800' : 'bg-brand-50 text-brand-600',
              )}
            >
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold tracking-[0.14em] text-brand-600 uppercase">{t('pub.course.step', { n: i + 1 })}</p>
              <h3 className="mt-0.5 font-bold text-ink-100">{l.title}</h3>
              {l.summary && <p className="mt-1 text-sm leading-relaxed text-ink-500">{l.summary}</p>}
              {parts.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {parts.map((p) => {
                    const on = signedIn && p.done
                    return (
                      <li
                        key={p.key}
                        className={cx(
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold',
                          on ? 'bg-emerald-500/12 text-emerald-800' : 'bg-ink-800 text-ink-500',
                        )}
                      >
                        <Icon name={on ? 'check' : p.icon} className="size-3.5" />
                        {p.label}
                        {on && <span className="sr-only">: {t('pub.course.done')}</span>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
            <ButtonLink to={signedIn ? `/lab/${l.id}` : '/kirish'} variant={complete ? 'outline' : 'soft'} size="sm" className="sm:self-center">
              {t('courses.open')}
              <Icon name="arrowRight" className="size-4" />
            </ButtonLink>
          </li>
        )
      })}
    </ol>
  )
}
