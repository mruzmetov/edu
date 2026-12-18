import { lazy, type ComponentType } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, ErrorNote } from '../components/ui'

const RELOAD_FLAG = 'lazy-reload-at'

/** Kodning alohida bo'lagi yuklanmasa ko'rsatiladigan oyna (masalan, internet uzilganda) */
function ChunkError() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <ErrorNote>{t('layout.chunkError')}</ErrorNote>
      <Button onClick={() => window.location.reload()}>{t('layout.reload')}</Button>
    </div>
  )
}

/**
 * Sahifani alohida JS bo'lagi sifatida yuklaydi (React.lazy).
 * Yangi versiya chiqqanda eski oynadagi fayl nomlari yo'qolgan bo'lishi mumkin:
 * shunda sahifa bir marta o'zi yangilanadi; yana xato bo'lsa, qayta yuklash tugmasi chiqadi.
 */
export function lazyPage<M, K extends keyof M>(load: () => Promise<M>, name: K) {
  return lazy(async () => {
    try {
      const mod = await load()
      sessionStorage.removeItem(RELOAD_FLAG)
      return { default: mod[name] as ComponentType }
    } catch (err) {
      const last = Number(sessionStorage.getItem(RELOAD_FLAG) ?? 0)
      if (Date.now() - last > 60_000) {
        sessionStorage.setItem(RELOAD_FLAG, String(Date.now()))
        window.location.reload()
        return new Promise<never>(() => {})
      }
      console.error(err)
      return { default: ChunkError }
    }
  })
}
