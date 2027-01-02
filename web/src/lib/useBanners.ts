import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import type { Banner } from '../../../shared/types'
import { apiGet } from './api'

/**
 * Zaxira bannerlar: faqat API javob bermaganda (tarmoq xatosi) ko'rsatiladi, matni tanlangan tilda.
 * Admin bannerlarni o'chirgan yoki nofaol qilgan bo'lsa zaxira chiqmaydi: ro'yxat bo'sh qaytadi va karusel ko'rsatilmaydi.
 */
function fallbackBanners(t: TFunction): Banner[] {
  const one = (id: number, key: string, linkUrl: string, imageUrl: string): Banner => ({
    id,
    badge: t(`banner.fallback.${key}.badge`),
    title: t(`banner.fallback.${key}.title`),
    subtitle: t(`banner.fallback.${key}.subtitle`),
    cta: t(`banner.fallback.${key}.cta`),
    linkUrl,
    imageUrl,
  })
  return [one(-1, 'courses', '/kurslar', '/banners/python.webp'), one(-2, 'att', '/attestatsiya', '/banners/attestatsiya.webp')]
}

/** Bannerlar ro'yxati. null: hali yuklanmoqda; bo'sh massiv: faol banner yo'q */
export function useBanners(placement: 'hero' | 'login'): Banner[] | null {
  const { t, i18n } = useTranslation()
  const [state, setState] = useState<{ key: string; data: Banner[] | 'failed' } | null>(null)
  const key = `${placement}:${i18n.language}`

  useEffect(() => {
    const ctrl = new AbortController()
    apiGet<{ data: Banner[] }>(`/banners?placement=${placement}&lang=${i18n.language}`, { signal: ctrl.signal })
      .then((r) => setState({ key, data: r.data }))
      .catch(() => {
        if (!ctrl.signal.aborted) setState({ key, data: 'failed' })
      })
    return () => ctrl.abort()
  }, [placement, i18n.language, key])

  return useMemo(() => {
    if (!state) return null
    // Til almashganda yangi javob kelguncha avvalgi bannerlar turadi (sahifa sakramaydi)
    return state.data === 'failed' ? fallbackBanners(t) : state.data
  }, [state, t])
}
