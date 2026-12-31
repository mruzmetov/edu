import { useTranslation } from 'react-i18next'
import { Icon } from '../icons/Icon'

export interface XpInfo {
  level: number
  into: number
  next: number
  total: number
}

/** Ball olinganda yuqori o'ng burchakda chiqadigan bildirishnoma (pastda «Keyingi dars» tugmasini yopib qo'yardi) */
export function XpToast({ gained, xp }: { gained: number; xp: XpInfo }) {
  const { t } = useTranslation()
  const pct = xp.next > 0 ? Math.min(100, Math.round((xp.into / xp.next) * 100)) : 0
  return (
    <div role="status" className="bg-brand-gradient fixed top-20 right-5 z-50 w-72 rounded-3xl p-5 text-white shadow-pop">
      <div className="flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-2xl bg-white/15">
          <Icon name="sparkle" className="size-6 text-sand-300" />
        </span>
        <div>
          <p className="text-xs font-semibold tracking-wide text-white/75 uppercase">{t('learnUi.lab.toastTitle')}</p>
          <p className="text-2xl font-extrabold">{t('lab.xpGained', { n: gained })}</p>
        </div>
      </div>
      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
        <div className="h-full rounded-full bg-sand-300" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-sm text-white/85">
        {t('lab.level', { level: xp.level })} · {xp.into}/{xp.next} XP
      </p>
    </div>
  )
}
