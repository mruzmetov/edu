import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../icons/Icon'
import { Container } from '../ui'
import { TELEGRAM_CHANNEL_URL, TEST_MODE } from '../../config/site'

const STORAGE_KEY = 'edu.testNotice'

/** Yopilgan bo'lsa shu brauzer oynasi yopilguncha qayta chiqmaydi (keyingi kirishda yana ko'rinadi) */
function wasDismissed(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Bosh sahifa tepasidagi "sayt test rejimida" belgisi: miltillovchi nuqta va sirpanuvchi yorug'lik bilan.
 * O'chirish: config/site.ts dagi TEST_MODE = false.
 */
export function TestModeNotice() {
  const { t } = useTranslation()
  const [hidden, setHidden] = useState(wasDismissed)
  if (!TEST_MODE || hidden) return null

  const dismiss = () => {
    setHidden(true)
    try {
      sessionStorage.setItem(STORAGE_KEY, '1')
    } catch {
      /* xotira yopiq bo'lsa: faqat shu sahifada yashiriladi */
    }
  }

  return (
    <aside aria-label={t('pub.home.testMode.badge')} className="relative overflow-hidden border-b border-sand-500/25 bg-sand-300/40">
      {/* Sirpanib o'tadigan yorug'lik: belgi "jonli" ekanini bildiradi */}
      <span aria-hidden="true" className="animate-test-shine pointer-events-none absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-transparent via-white/55 to-transparent dark:via-white/10" />
      <Container className="relative flex items-center gap-2.5 py-1">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-600 py-0.5 pr-2.5 pl-2 text-[10px] font-bold tracking-[0.08em] text-white uppercase">
          <span className="relative flex size-1.5" aria-hidden="true">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-sand-300 opacity-80 motion-reduce:animate-none" />
            <span className="relative inline-flex size-1.5 rounded-full bg-sand-300" />
          </span>
          {t('pub.home.testMode.badge')}
        </span>
        <p className="min-w-0 flex-1 truncate text-xs text-ink-300">
          {/* Telefonda joy tor: izoh yashiriladi, nishon va havola qoladi */}
          <span className="hidden sm:inline">{t('pub.home.testMode.text')} </span>
          <a href={TELEGRAM_CHANNEL_URL} target="_blank" rel="noreferrer" className="font-semibold whitespace-nowrap text-brand-700 underline-offset-2 hover:underline">
            {t('pub.home.testMode.link')}
          </a>
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t('pub.home.testMode.close')}
          title={t('pub.home.testMode.close')}
          className="-mr-1.5 grid size-6 shrink-0 place-items-center rounded-full text-ink-500 transition hover:bg-ink-100/8 hover:text-ink-100"
        >
          <Icon name="close" className="size-3.5" />
        </button>
      </Container>
    </aside>
  )
}
