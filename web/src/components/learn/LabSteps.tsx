import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '../icons/Icon'
import { Card, ProgressBar, cx } from '../ui'

export type LabTab = 'video' | 'slides' | 'practice' | 'test' | 'sim'

export const TAB_ICONS: Record<LabTab, IconName> = { video: 'play', slides: 'slides', practice: 'keyboard', test: 'test', sim: 'monitor' }

/**
 * Yon kartochka: laboratoriya bosqichlari ro'yxati (bajarilganlari belgilangan) va umumiy jarayon.
 * Bosqichni bosish o'sha bo'limni ochadi.
 */
export function LabSteps({ tabs, current, done, onSelect, passPercent, bestScore }: { tabs: LabTab[]; current: LabTab; done: Record<LabTab, boolean>; onSelect: (k: LabTab) => void; passPercent: number; bestScore: number | null }) {
  const { t } = useTranslation()
  // Simulyatsiya holati serverda saqlanmaydi, shuning uchun jarayon hisobiga kirmaydi
  const tracked = tabs.filter((k) => k !== 'sim')
  const doneCount = tracked.filter((k) => done[k]).length
  const pct = tracked.length ? (doneCount / tracked.length) * 100 : 0

  return (
    <Card>
      <h2 className="text-base font-bold text-ink-100">{t('learnUi.lab.stepsTitle')}</h2>
      {tracked.length > 0 && (
        <>
          <p className="mt-1 text-sm text-ink-500">{t('learnUi.lab.stepsDone', { done: doneCount, total: tracked.length })}</p>
          <ProgressBar value={pct} label={t('learnUi.lab.progressLabel')} className="mt-3" />
        </>
      )}

      <ol className="mt-5 space-y-1.5">
        {tabs.map((k, i) => {
          const active = k === current
          const isDone = done[k]
          return (
            <li key={k}>
              <button
                type="button"
                onClick={() => onSelect(k)}
                aria-current={active ? 'step' : undefined}
                className={cx(
                  'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm transition',
                  active ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-200' : 'text-ink-300 hover:bg-ink-800 hover:text-ink-100',
                )}
              >
                <span
                  className={cx(
                    'grid size-8 shrink-0 place-items-center rounded-xl',
                    isDone ? 'bg-emerald-500/12 text-emerald-700' : active ? 'bg-brand-500 text-white' : 'bg-ink-800 text-ink-500',
                  )}
                >
                  {isDone ? <Icon name="check" className="size-4" strokeWidth={2.4} /> : <Icon name={TAB_ICONS[k]} className="size-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {i + 1}. {t(`lab.tabs.${k}`)}
                  </span>
                  {k !== 'sim' && <span className="block text-xs text-ink-500">{isDone ? t('learnUi.lab.stepDone') : active ? t('learnUi.lab.stepCurrent') : t('learnUi.lab.stepTodo')}</span>}
                </span>
                {active && <Icon name="chevronRight" className="size-4 shrink-0" />}
              </button>
            </li>
          )
        })}
      </ol>

      <dl className="mt-5 grid grid-cols-2 gap-2 border-t border-ink-100/8 pt-5">
        <div className="rounded-2xl bg-ink-800 p-3">
          <dt className="text-[11px] font-semibold text-ink-500 uppercase">{t('learnUi.lab.passMark')}</dt>
          <dd className="mt-1 text-lg font-extrabold text-ink-100 tabular-nums">{passPercent}%</dd>
        </div>
        <div className="rounded-2xl bg-ink-800 p-3">
          <dt className="text-[11px] font-semibold text-ink-500 uppercase">{t('learnUi.lab.bestScore')}</dt>
          <dd className="mt-1 text-lg font-extrabold text-ink-100 tabular-nums">{bestScore == null ? '—' : `${bestScore}%`}</dd>
        </div>
      </dl>
      <p className="mt-4 flex items-center gap-2 text-xs text-ink-500">
        <Icon name="sparkle" className="size-4 text-sand-500" />
        {t('learnUi.lab.xpNote')}
      </p>
    </Card>
  )
}
