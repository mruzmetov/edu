import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiGet } from './api'

export interface SectionSummary {
  id: number
  slug: string
  name: string
  description: string | null
  icon: string | null
  coverUrl: string | null
  courseCount: number
}

export interface FieldSummary {
  slug: string
  name: string
  description: string | null
  icon: string | null
  coverUrl: string | null
  sections: SectionSummary[]
}

export const fieldHref = (field: string) => `/sohalar/${field}`
export const sectionHref = (field: string, section: string) => `/sohalar/${field}/${section}`

const cache = new Map<string, Promise<FieldSummary[]>>()

/** Sohalar ro'yxati (navbar, footer va bosh sahifa bitta so'rovdan foydalanadi). */
export function useFields(): FieldSummary[] | null {
  const { i18n } = useTranslation()
  const lang = i18n.language
  const [data, setData] = useState<FieldSummary[] | null>(null)
  useEffect(() => {
    let alive = true
    let p = cache.get(lang)
    if (!p) {
      p = apiGet<{ data: FieldSummary[] }>(`/fields?lang=${lang}`).then((r) => r.data)
      p.catch(() => cache.delete(lang))
      cache.set(lang, p)
    }
    p.then((d) => alive && setData(d)).catch(() => alive && setData([]))
    return () => {
      alive = false
    }
  }, [lang])
  return data
}
