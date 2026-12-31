import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { SITE_URL } from '../../../../shared/contact'

/**
 * Sahifa sarlavhasi, canonical havola va qidiruv tizimlari uchun belgi (bitta joyda).
 * - Har bir sahifaning o'z sarlavhasi bor (avval hamma sahifada bir xil edi).
 * - Ochiq sahifalarga canonical qo'yiladi: asosiy domen, so'rov parametrlarisiz.
 * - Kirish talab qiladigan va topilmagan sahifalar indekslanmaydi (noindex). Sayt bitta sahifali ilova bo'lgani uchun
 *   noma'lum manzil ham 200 qaytaradi; noindex uni qidiruv natijalariga chiqarmaydi.
 */
const ROUTES: { test: RegExp; key: string; index: boolean }[] = [
  { test: /^\/$/, key: 'home', index: true },
  { test: /^\/kurslar(\/[^/]+)?$/, key: 'courses', index: true },
  { test: /^\/yonalishlar$/, key: 'directions', index: true },
  { test: /^\/attestatsiya(\/[^/]+)?$/, key: 'attestation', index: true },
  { test: /^\/qanday-ishlaydi$/, key: 'how', index: true },
  { test: /^\/oqituvchilar$/, key: 'teachers', index: true },
  { test: /^\/yordam$/, key: 'help', index: true },
  { test: /^\/shartlar$/, key: 'terms', index: true },
  { test: /^\/maxfiylik$/, key: 'privacy', index: true },
  { test: /^\/kirish$/, key: 'login', index: false },
  { test: /^\/sertifikat\/[^/]+$/, key: 'certificate', index: false },
  { test: /^\/lab\/[^/]+$/, key: 'lab', index: false },
  { test: /^\/mashq\/zaif-harflar$/, key: 'practice', index: false },
  { test: /^\/panel$/, key: 'dashboard', index: false },
  { test: /^\/kalendar$/, key: 'calendar', index: false },
  { test: /^\/profil$/, key: 'profile', index: false },
  { test: /^\/admin(\/.*)?$/, key: 'admin', index: false },
  { test: /^\/oqituvchi(\/.*)?$/, key: 'teach', index: false },
]

const cleanPath = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname) || '/'

function setTag(selector: string, create: () => HTMLElement, apply: ((el: HTMLElement) => void) | null) {
  let el = document.head.querySelector<HTMLElement>(selector)
  if (!apply) {
    el?.remove()
    return
  }
  if (!el) {
    el = create()
    document.head.appendChild(el)
  }
  apply(el)
}

const withSuffix = (title: string, suffix: string) => `${title} · ${suffix}`

/** App ichida marshrutlardan OLDIN chiziladi: sahifaning o'z sarlavhasi (usePageTitle) undan keyin qo'yiladi */
export function Seo() {
  const { pathname } = useLocation()
  const { t, i18n } = useTranslation()

  useEffect(() => {
    const path = cleanPath(pathname)
    const route = ROUTES.find((r) => r.test.test(path))
    const key = route?.key ?? 'notFound'
    document.title = key === 'home' ? t('seo.titles.home') : withSuffix(t(`seo.titles.${key}`), t('seo.suffix'))

    const indexable = !!route?.index
    setTag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), indexable ? (el) => el.setAttribute('href', SITE_URL + (path === '/' ? '/' : path)) : null)
    setTag('meta[name="robots"]', () => Object.assign(document.createElement('meta'), { name: 'robots' }), indexable ? null : (el) => el.setAttribute('content', 'noindex, nofollow'))
  }, [pathname, i18n.language, t])

  return null
}

/** Ma'lumot yuklangach sahifaning aniq sarlavhasi (kurs, fan yoki dars nomi) */
export function usePageTitle(title: string | null | undefined) {
  const { t, i18n } = useTranslation()
  useEffect(() => {
    if (title) document.title = withSuffix(title, t('seo.suffix'))
  }, [title, i18n.language, t])
}
