import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import uz from './uz.json'
import publicUz from './sections/public.uz.json'
import learnUz from './sections/learn.uz.json'
import adminUz from './sections/admin.uz.json'
import { merge, type Dict } from './merge'

export const SUPPORTED_LOCALES = ['uz', 'ru'] as const
export type Locale = (typeof SUPPORTED_LOCALES)[number]
const STORAGE_KEY = 'edu.locale'

// O'zbek tili (asosiy va zaxira til) asosiy faylda; boshqa tillar kerak bo'lganda yuklanadi
const loaders: Record<Exclude<Locale, 'uz'>, () => Promise<{ default: Dict }>> = {
  ru: () => import('./ru'),
}

i18n.use(initReactI18next).init({
  resources: { uz: { translation: merge(uz, publicUz, learnUz, adminUz) } },
  lng: 'uz',
  fallbackLng: 'uz',
  interpolation: { escapeValue: false },
  returnObjects: true,
})

/**
 * Tilni almashtirish: lug'at hali yuklanmagan bo'lsa, avval yuklaydi, keyin almashtiradi.
 * Tilni faqat shu funksiya orqali o'zgartiring (i18n.changeLanguage ni to'g'ridan-to'g'ri chaqirmang).
 */
export async function setLocale(lng: Locale): Promise<void> {
  if (lng !== 'uz' && !i18n.hasResourceBundle(lng, 'translation')) {
    const dict = (await loaders[lng]()).default
    i18n.addResourceBundle(lng, 'translation', dict, true, true)
  }
  await i18n.changeLanguage(lng)
}

const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null

/**
 * Foydalanuvchi shu brauzerda tilni o'zi tanlagan bo'lsa o'sha til, aks holda null
 * (sayt shunchaki standart o'zbek tilida ochilgan: bu tanlov emas, hisobdagi tilni almashtirmasligi kerak).
 */
export function chosenLocale(): Locale | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'uz' || v === 'ru' ? v : null
  } catch {
    return null
  }
}
if (typeof document !== 'undefined') document.documentElement.lang = 'uz'

i18n.on('languageChanged', (lng) => {
  localStorage.setItem(STORAGE_KEY, lng)
  document.documentElement.lang = lng
})

/**
 * Saqlangan til tayyor bo'lgach bajariladi: main.tsx sahifani shundan keyin chizadi,
 * shunda rus tilidagi foydalanuvchi o'zbekcha matnni bir lahza ko'rmaydi va API ikki marta chaqirilmaydi.
 * Lug'at yuklanmasa (internet yo'q), sayt o'zbek tilida ochiladi.
 */
export const i18nReady: Promise<void> = saved === 'ru' ? setLocale('ru').catch(() => undefined) : Promise.resolve()

export default i18n
