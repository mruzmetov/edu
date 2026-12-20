export type Dict = Record<string, unknown>

const isObj = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Bo'lim fayllarini asosiy lug'atga chuqur qo'shadi (bo'lim kalitlari ustun) */
export function merge(...parts: Dict[]): Dict {
  const out: Dict = {}
  for (const p of parts)
    for (const [k, v] of Object.entries(p)) out[k] = isObj(v) && isObj(out[k]) ? merge(out[k] as Dict, v) : v
  return out
}
