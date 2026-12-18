import { useTranslation } from 'react-i18next'
import { directionHref } from '../config/site'

export interface DirectionLink {
  /** Joriy tildagi nom (ko'rsatish uchun) */
  label: string
  /** O'zbekcha nom: kurs kategoriyasi bazada shu ko'rinishda saqlanadi, URL'da shu ishlatiladi */
  key: string
  href: string
}

/**
 * Yo'nalishlar ro'yxati. Kategoriyalar uz/ru lug'atlarida bir xil tartibda, shuning uchun
 * havola tildan qat'i nazar o'zbekcha nom bilan quriladi (aks holda ruscha nom bo'yicha filtr bo'sh qaytadi).
 */
export function useDirectionLinks(): DirectionLink[] {
  const { t, i18n } = useTranslation()
  const labels = t('categories', { returnObjects: true }) as unknown
  const uz = i18n.getFixedT('uz')('categories', { returnObjects: true }) as unknown
  if (!Array.isArray(labels)) return []
  const keys = Array.isArray(uz) ? (uz as string[]) : []
  return (labels as string[]).map((label, i) => {
    const key = keys[i] ?? label
    return { label, key, href: directionHref(key) }
  })
}
