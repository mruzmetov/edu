import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useConfirm } from './ui'

/**
 * Saqlanmagan o'zgarishlar bo'lsa sahifadan chiqishdan oldin so'raydi.
 *  - sahifani yopish yoki yangilash: brauzerning o'z ogohlantirishi (beforeunload);
 *  - sayt ichidagi havola (yon menyu, "ro'yxatga qaytish"): tasdiqlash oynasi, "Ha" bo'lsa o'sha manzilga o'tiladi.
 * Kod orqali o'tishlar (saqlagandan yoki o'chirgandan keyingi navigate) to'silmaydi.
 * Brauzerning "orqaga" tugmasi to'silmaydi: ilova oddiy BrowserRouter'da, unda o'tishni to'xtatib bo'lmaydi.
 */
export function useUnsavedGuard(dirty: boolean) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { confirm, dialog } = useConfirm()
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    if (!dirty) return
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      // Eski brauzerlar uchun
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [dirty])

  useEffect(() => {
    if (!dirty || asking) return
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      // Yangi oynada ochiladigan, yuklab olinadigan va boshqa saytga olib boradigan havolalar sahifani tark etmaydi
      if (!a || a.target === '_blank' || a.hasAttribute('download') || a.origin !== window.location.origin) return
      const to = a.pathname + a.search + a.hash
      // Shu sahifaning ichidagi langar (#video) ham chiqish emas
      if (a.pathname === window.location.pathname && a.search === window.location.search) return
      e.preventDefault()
      e.stopPropagation()
      setAsking(true)
      void confirm(t('adminUi.labEdit.leaveTitle'), { detail: t('adminUi.labEdit.leaveText'), confirmLabel: t('adminUi.labEdit.leaveYes'), icon: 'arrowRight', tone: 'danger' }).then((ok) => {
        setAsking(false)
        if (ok) navigate(to)
      })
    }
    // Capture bosqichi: React Router havolani o'zi ishlab yuborishidan oldin ushlanadi
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [dirty, asking, confirm, navigate, t])

  return { dialog }
}
