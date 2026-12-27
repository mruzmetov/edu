import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CYRILLIC, isNewLetter, toOld, type NewLetter } from '../../../../shared/alphabet'
import { DEFAULT_LANGUAGE, LANGUAGES, type LanguageId } from '../../../../shared/languages'
import { Icon } from '../icons/Icon'
import { Button, cx } from '../ui'
import { NewLetters } from './NewLetters'

/** Harf bilan tanishuv: eski va yangi shakli, kirilldagi juftligi, misol so'zlar va alifbodagi o'rni. Baholanmaydi */
export function MeetStep({ lang, items, onDone }: { lang: LanguageId; items: string[]; onDone: () => void }) {
  const { t } = useTranslation()
  const [at, setAt] = useState(0)
  const [raw, ...words] = items[at].split(' ')
  const letter = raw.toLowerCase()
  const upper = letter.toUpperCase()
  // Eski yozuv bilan solishtirish faqat o'zbekchada ma'noli (nemischa yoki turkcha ö ham bor)
  const isNew = lang === DEFAULT_LANGUAGE && isNewLetter(letter)

  return (
    <div>
      <div className="bg-brand-gradient flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-3xl px-5 py-8 text-white">
        {isNew && (
          <>
            <span className="text-3xl font-bold text-white/80 sm:text-4xl">
              <span className="sr-only">{t('practice.meet.old')}: </span>
              {toOld(upper)} {toOld(letter)}
            </span>
            <Icon name="arrowRight" className="size-8 text-sand-300" strokeWidth={2.4} />
          </>
        )}
        <span className="text-6xl font-extrabold sm:text-7xl">
          <span className="sr-only">{t('practice.meet.new')}: </span>
          {upper === letter ? letter : `${upper} ${letter}`}
        </span>
      </div>

      {isNew && (
        <p className="mt-4 text-sm text-ink-300">
          {t('practice.meet.cyrillic')}{' '}
          <b className="text-ink-100">
            {CYRILLIC[letter as NewLetter].toUpperCase()} {CYRILLIC[letter as NewLetter]}
          </b>
          . {t('practice.meet.oneLetter')}
        </p>
      )}

      <ul lang={LANGUAGES[lang].tag} className="mt-4 grid gap-2 sm:grid-cols-2">
        {words.map((w, i) => (
          <li key={i} className="flex items-center gap-3 rounded-2xl border border-ink-100/8 bg-ink-900 px-4 py-3">
            {isNew && toOld(w) !== w && (
              <span className="text-ink-500">
                <span className="sr-only">{t('practice.meet.old')}: </span>
                {toOld(w)}
              </span>
            )}
            {isNew && toOld(w) !== w && <Icon name="arrowRight" className="size-4 shrink-0 text-ink-500" />}
            <span className="text-lg font-bold text-ink-100">
              {lang === DEFAULT_LANGUAGE ? <NewLetters text={w} /> : w}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-5 text-xs font-semibold text-ink-500">{t('practice.meet.alphabet')}</p>
      <ol lang={LANGUAGES[lang].tag} className="mt-2 flex flex-wrap gap-1">
        {LANGUAGES[lang].letters.map((l) => (
          <li
            key={l}
            aria-current={l.toLowerCase() === letter ? 'true' : undefined}
            className={cx(
              'grid size-8 place-items-center rounded-lg text-sm font-bold',
              l.toLowerCase() === letter ? 'bg-brand-500 text-white' : lang === DEFAULT_LANGUAGE && isNewLetter(l) ? 'bg-sand-300/60 text-brand-700' : 'bg-ink-800 text-ink-300',
            )}
          >
            {l}
          </li>
        ))}
      </ol>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {at > 0 && (
          <Button variant="outline" onClick={() => setAt(at - 1)}>
            <Icon name="chevronLeft" className="size-4" />
            {t('practice.back')}
          </Button>
        )}
        <Button onClick={() => (at + 1 < items.length ? setAt(at + 1) : onDone())}>
          {at + 1 < items.length ? t('practice.meet.next') : t('practice.continue')}
          <Icon name="arrowRight" className="size-4" />
        </Button>
        {items.length > 1 && (
          <span className="ml-auto text-sm text-ink-500 tabular-nums">
            {at + 1} / {items.length}
          </span>
        )}
      </div>
    </div>
  )
}
