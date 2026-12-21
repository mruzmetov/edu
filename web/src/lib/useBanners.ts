import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Banner } from '../../../shared/types'
import { apiGet } from './api'

/** API ishlamasa ham sahifa bo'sh qolmasligi uchun zaxira bannerlar */
const FALLBACK: Banner[] = [
  {
    id: -1,
    badge: 'Attestatsiya',
    title: "Oliy toifa o'qituvchi sertifikatini oling va 70% ustamaga ega bo'ling",
    subtitle: "Attestatsiya fanlari bo'yicha video darslar, testlar va sinov imtihonlari",
    cta: 'Batafsil',
    linkUrl: '/attestatsiya',
    imageUrl: '/banners/attestatsiya.webp',
  },
  {
    id: -2,
    badge: "Yangi yo'nalish",
    title: "Kiberxavfsizlik sohasi mutaxassisi bo'lishni istaysizmi?",
    subtitle: "Virtual laboratoriyalarda amaliy mashg'ulotlar bilan noldan boshlang",
    cta: "Kursni ko'rish",
    linkUrl: '/kurslar',
    imageUrl: '/banners/kiberxavfsizlik.webp',
  },
]

export function useBanners(placement: 'hero' | 'login') {
  const { i18n } = useTranslation()
  const [banners, setBanners] = useState<Banner[]>(FALLBACK)

  useEffect(() => {
    const ctrl = new AbortController()
    apiGet<{ data: Banner[] }>(`/banners?placement=${placement}&lang=${i18n.language}`, { signal: ctrl.signal })
      .then((r) => r.data.length > 0 && setBanners(r.data))
      .catch(() => {})
    return () => ctrl.abort()
  }, [placement, i18n.language])

  return banners
}
