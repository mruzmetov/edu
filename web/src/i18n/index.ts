import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import uz from './uz.json'
import ru from './ru.json'
import publicUz from './sections/public.uz.json'
import publicRu from './sections/public.ru.json'
import learnUz from './sections/learn.uz.json'
import learnRu from './sections/learn.ru.json'
import adminUz from './sections/admin.uz.json'
import adminRu from './sections/admin.ru.json'

export const SUPPORTED_LOCALES = ['uz', 'ru'] as const
const STORAGE_KEY = 'edu.locale'

type Dict = Record<string, unknown>
const isObj = (v: unknown): v is Dict => typeof v === 'object' && v !== null && !Array.isArray(v)
/** Bo'lim fayllarini asosiy lug'atga chuqur qo'shadi (bo'lim kalitlari ustun) */
function merge(...parts: Dict[]): Dict {
  const out: Dict = {}
  for (const p of parts)
    for (const [k, v] of Object.entries(p)) out[k] = isObj(v) && isObj(out[k]) ? merge(out[k] as Dict, v) : v
  return out
}

const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
const initial = saved === 'ru' ? 'ru' : 'uz'

i18n.use(initReactI18next).init({
  resources: {
    uz: { translation: merge(uz, publicUz, learnUz, adminUz) },
    ru: { translation: merge(ru, publicRu, learnRu, adminRu) },
  },
  lng: initial,
  fallbackLng: 'uz',
  interpolation: { escapeValue: false },
  returnObjects: true,
})

if (typeof document !== 'undefined') document.documentElement.lang = initial

i18n.on('languageChanged', (lng) => {
  localStorage.setItem(STORAGE_KEY, lng)
  document.documentElement.lang = lng
})

export default i18n
