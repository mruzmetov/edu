import { useTranslation } from 'react-i18next'
import { ButtonLink, cx } from '../ui'
import { loginState } from '../../lib/returnTo'
import { blockingPart, type PartKey } from '../../lib/lessonParts'
import { Icon, type IconName } from '../icons/Icon'

export interface LabItem {
  id: number
  title: string
  summary: string | null
  hasVideo: boolean
  hasSlides: boolean
  hasPractice?: boolean
  hasSim?: boolean
  questionCount: number
  /** Pullik kursda kirish ochilmaguncha yopiq dars */
  locked?: boolean
  /** Navbati kelmagan: oldingi darsdan o'tilgach ochiladi */
  waiting?: boolean
  /** Darsdan o'tilgan (testi yoki mashqi topshirilgan, bo'lmasa materiallari ko'rilgan) */
  done?: boolean
  /** Pullik kursning bepul tanishuv darsi */
  preview?: boolean
  /** Hali e'lon qilinmagan dars (faqat admin va kurs muallifi ko'radi) */
  draft?: boolean
  progress: { video: boolean; slides: boolean; test: boolean; bestScore: number | null; practice?: boolean; practiceBest?: number | null; sim?: boolean }
}

export interface LessonPart {
  key: PartKey
  icon: IconName
  label: string
  done: boolean
  /** Oldingi bo'lim tugamagan (kurs muallifi va admin uchun hisobga olinmaydi) */
  locked: boolean
}

/** Laboratoriyaning tarkibiy qismlari (video, prezentatsiya, mashq, test) va ularning holati */
export function labParts(l: LabItem, t: (k: string) => string): LessonPart[] {
  const parts: Omit<LessonPart, 'locked'>[] = []
  if (l.hasVideo) parts.push({ key: 'video', icon: 'play', label: t('lab.tabs.video'), done: l.progress.video })
  if (l.hasSlides) parts.push({ key: 'slides', icon: 'slides', label: t('lab.tabs.slides'), done: l.progress.slides })
  if (l.hasPractice)
    parts.push({
      key: 'practice',
      icon: 'keyboard',
      label: `${t('lab.tabs.practice')}${l.progress.practiceBest != null ? ` ${l.progress.practiceBest}%` : ''}`,
      done: !!l.progress.practice,
    })
  if (l.questionCount > 0)
    parts.push({
      key: 'test',
      icon: 'test',
      label: `${t('lab.tabs.test')}${l.progress.bestScore !== null ? ` ${l.progress.bestScore}%` : ''}`,
      done: l.progress.test,
    })
  if (l.hasSim) parts.push({ key: 'sim', icon: 'monitor', label: t('lab.tabs.sim'), done: !!l.progress.sim })
  return parts.map((p, i) => ({ ...p, locked: !l.done && blockingPart(parts, i) >= 0 }))
}

/**
 * Laboratoriyalar ro'yxati raqamlangan qadamlar ko'rinishida.
 * Kirgan foydalanuvchi uchun har bir qism holati ko'rsatiladi; "Ochish" kirmagan bo'lsa /kirish ga olib boradi.
 * preview: pullik kurs hali sotib olinmagan (ochiq darsga "Bepul dars" belgisi, qolganlariga qulf).
 */
export function LabStepList({ labs, signedIn, preview = false }: { labs: LabItem[]; signedIn: boolean; preview?: boolean }) {
  const { t } = useTranslation()
  const need = labs.find((l) => !l.done)
  return (
    <ol className="space-y-3">
      {labs.map((l, i) => {
        const parts = labParts(l, (k) => t(k))
        const complete = signedIn && !!l.done
        const shut = l.locked || l.waiting
        return (
          <li
            key={l.id}
            data-reveal
            className="flex flex-col gap-4 rounded-3xl border border-ink-700 bg-ink-900 p-5 shadow-card transition hover:border-brand-200 sm:flex-row sm:items-center"
          >
            <span
              className={cx(
                'grid size-12 shrink-0 place-items-center rounded-2xl text-base font-extrabold',
                shut ? 'bg-ink-800 text-ink-500' : complete ? 'bg-emerald-500/12 text-emerald-800' : 'bg-brand-50 text-brand-600',
              )}
            >
              {shut ? <Icon name="lock" className="size-5" /> : complete ? <Icon name="check" className="size-5" strokeWidth={2.6} /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-[11px] font-bold tracking-[0.14em] text-teal-700 uppercase">
                {t('pub.course.step', { n: i + 1 })}
                {preview && !l.locked && <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] tracking-normal text-emerald-800 normal-case">{t('courses.freeLesson')}</span>}
                {l.draft && <span className="rounded-full bg-ink-800 px-2 py-0.5 text-[10px] tracking-normal text-ink-500 normal-case">{t('courses.draftLesson')}</span>}
              </p>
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
            {l.locked ? (
              <span title={t('courses.lockedHint')} className="inline-flex h-8 items-center gap-1.5 self-start rounded-full bg-ink-800 px-3.5 text-xs font-semibold text-ink-500 sm:self-center">
                <Icon name="lock" className="size-3.5" />
                {t('courses.locked')}
                <span className="sr-only">: {t('courses.lockedHint')}</span>
              </span>
            ) : l.waiting ? (
              <span className="flex items-start gap-1.5 text-xs leading-snug text-ink-500 sm:max-w-[11rem] sm:self-center">
                <Icon name="lock" className="mt-0.5 size-3.5 shrink-0" />
                {t('learnUi.outline.waitingFor', { name: need?.title ?? '' })}
              </span>
            ) : (
              <ButtonLink to={signedIn ? `/lab/${l.id}` : '/kirish'} state={signedIn ? undefined : loginState(`/lab/${l.id}`)} variant={complete ? 'outline' : 'soft'} size="sm" className="sm:self-center">
                {t('courses.open')}
                <Icon name="arrowRight" className="size-4" />
              </ButtonLink>
            )}
          </li>
        )
      })}
    </ol>
  )
}
