import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { ALL_GROUPS, GOAL_GROUPS, SUBJECT_GROUPS, type CatalogGroupDef } from '../config/catalog'
import type { IconName } from '../components/icons/Icon'

export const normCategory = (s: string | null | undefined) => (s ?? '').trim().toLocaleLowerCase()

export interface CatalogDirection {
  id: string
  /** O'zbekcha nom: kurs `category` maydonida va URL'da shu ishlatiladi */
  value: string
  label: string
  href: string
}

export interface CatalogGroup {
  id: string
  icon: IconName
  value: string
  label: string
  text: string
  href: string
  goal: boolean
  directions: CatalogDirection[]
}

/** `?yonalish=` qiymatining ma'nosi: bo'lim, yo'nalish yoki katalogda yo'q nom */
export interface CatalogFilter {
  group?: CatalogGroup
  direction?: CatalogDirection
  /** Mos keladigan kurs kategoriyalari (normallashtirilgan) */
  matches: Set<string>
}

type Translate = (key: string) => string

const hrefFor = (value: string) => `/kurslar?yonalish=${encodeURIComponent(value)}`

/**
 * Katalog modeli (React'siz, test qilinadi).
 * @param uz   o'zbekcha nom (URL va bazadagi qiymat)
 * @param tr   joriy tildagi nom (ko'rsatish uchun)
 */
export function createCatalog(uz: Translate, tr: Translate) {
  const build = (g: CatalogGroupDef & { to?: string }, goal: boolean): CatalogGroup => {
    const value = uz(`catalog.groups.${g.id}.name`)
    return {
      id: g.id,
      icon: g.icon,
      value,
      label: tr(`catalog.groups.${g.id}.name`),
      text: tr(`catalog.groups.${g.id}.text`),
      href: g.to ?? hrefFor(value),
      goal,
      directions: g.directions.map((d) => {
        const v = uz(`catalog.directions.${d.id}`)
        return { id: d.id, value: v, label: tr(`catalog.directions.${d.id}`), href: hrefFor(v) }
      }),
    }
  }
  const subjects = SUBJECT_GROUPS.map((g) => build(g, false))
  const goals = GOAL_GROUPS.map((g) => build(g, true))
  const all = [...subjects, ...goals]

  // Har bir nom (yangi va eski) → bo'lim / yo'nalish
  const groupByName = new Map<string, CatalogGroup>()
  const dirByName = new Map<string, { group: CatalogGroup; direction: CatalogDirection }>()
  ALL_GROUPS.forEach((def, gi) => {
    const group = all[gi]
    for (const n of [group.value, ...(def.legacy ?? [])]) groupByName.set(normCategory(n), group)
    def.directions.forEach((dd, di) => {
      const direction = group.directions[di]
      for (const n of [direction.value, ...(dd.legacy ?? [])]) dirByName.set(normCategory(n), { group, direction })
    })
  })
  const legacyOf = (dirId: string) => ALL_GROUPS.flatMap((g) => g.directions).find((d) => d.id === dirId)?.legacy ?? []
  const groupMatches = (group: CatalogGroup) => {
    const def = ALL_GROUPS.find((g) => g.id === group.id)
    const names = [group.value, ...(def?.legacy ?? []), ...group.directions.flatMap((d) => [d.value, ...legacyOf(d.id)])]
    return new Set(names.map(normCategory))
  }

  /** Kurs kategoriyasi qaysi bo'lim/yo'nalishga tegishli */
  function locate(category: string): { group?: CatalogGroup; direction?: CatalogDirection } {
    const key = normCategory(category)
    const d = dirByName.get(key)
    if (d) return d
    const g = groupByName.get(key)
    return g ? { group: g } : {}
  }

  /** `?yonalish=` qiymatini filtrga aylantiradi: bo'lim tanlansa, uning barcha yo'nalishlari ham mos keladi */
  function resolve(param: string): CatalogFilter {
    const key = normCategory(param)
    if (!key) return { matches: new Set() }
    const g = groupByName.get(key)
    if (g) return { group: g, matches: groupMatches(g) }
    const d = dirByName.get(key)
    if (d) return { group: d.group, direction: d.direction, matches: new Set([d.direction.value, ...legacyOf(d.direction.id)].map(normCategory)) }
    return { matches: new Set([key]) }
  }

  /** Kategoriyaning joriy tildagi nomi (katalogda bo'lmasa, o'zi) */
  const labelOf = (category: string) => {
    const l = locate(category)
    return l.direction?.label ?? l.group?.label ?? category
  }

  /** Kategoriya sahifasi havolasi */
  const linkOf = (category: string) => {
    const l = locate(category)
    return l.direction?.href ?? l.group?.href ?? hrefFor(category)
  }

  return { subjects, goals, all, locate, resolve, labelOf, linkOf }
}

export type Catalog = ReturnType<typeof createCatalog>

/** Joriy tilga mos katalog */
export function useCatalog(): Catalog {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  return useMemo(() => {
    const uz = i18n.getFixedT('uz')
    return createCatalog((k) => uz(k), (k) => t(k))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, t])
}
