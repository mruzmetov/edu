import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '../icons/Icon'
import { ButtonLink } from '../ui'
import { loginState } from '../../lib/returnTo'
import { courseParts } from '../../lib/courseSummary'
import type { PartKey } from '../../lib/lessonParts'
import type { LabItem } from './LabStepList'

const ICONS: Record<PartKey, IconName> = { video: 'play', slides: 'slides', practice: 'keyboard', test: 'test', sim: 'monitor' }

/** Kurs sahifasidagi qisqacha mazmun: darslar soni va ichida nima borligi. Darslarning o'zi yon panelda (kirgan foydalanuvchiga) */
export function CourseSummary({ labs, slug, signedIn }: { labs: LabItem[]; slug: string; signedIn: boolean }) {
  const { t } = useTranslation()
  const tiles = [
    { key: 'lessons', icon: 'book' as IconName, count: labs.length, label: t('pub.course.lessons') },
    ...courseParts(labs).map((p) => ({ key: p.key as string, icon: ICONS[p.key], count: p.count, label: t(`learnUi.outline.partNames.${p.key}`) })),
  ]
  return (
    <div className="rounded-3xl border border-ink-700 bg-ink-900 p-5 shadow-card sm:p-6">
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
        {tiles.map((x) => (
          <li key={x.key} className="rounded-2xl bg-brand-50 p-4">
            <Icon name={x.icon} className="size-5 text-brand-600" />
            <p className="mt-2 text-2xl leading-none font-extrabold text-ink-100 tabular-nums">{x.count}</p>
            <p className="mt-1.5 text-sm leading-snug text-ink-500">{x.label}</p>
          </li>
        ))}
      </ul>
      {!signedIn && (
        <div className="mt-5 flex flex-col gap-3 border-t border-ink-700 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-sm leading-relaxed text-ink-500">
            <Icon name="lock" className="mt-0.5 size-4 shrink-0 text-brand-600" />
            {t('pub.course.guestNote')}
          </p>
          <ButtonLink to="/kirish" state={loginState(`/kurslar/${slug}`)} variant="soft" size="sm" className="shrink-0 self-start sm:self-center">
            {t('pub.course.guestAction')}
            <Icon name="arrowRight" className="size-4" />
          </ButtonLink>
        </div>
      )}
    </div>
  )
}
