import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/icons/Icon'
import { ButtonLink, Container } from '../../components/ui'

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute top-10 left-1/2 h-80 w-[36rem] -translate-x-1/2 rounded-full bg-lavender-300/50 blur-[100px]" />
      <Container className="relative flex flex-col items-center py-24 text-center sm:py-32">
        <p data-reveal className="bg-gradient-to-br from-brand-400 via-brand-600 to-brand-800 bg-clip-text text-8xl font-extrabold tracking-tight text-transparent sm:text-9xl">404</p>
        <h1 data-reveal className="mt-4 text-3xl font-extrabold tracking-tight text-ink-100">{t('notFound.title')}</h1>
        <p data-reveal className="mt-3 max-w-md text-ink-500">{t('pub.notFound.text')}</p>
        <div data-reveal className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/" size="lg">
            <Icon name="home" className="size-4" />
            {t('notFound.back')}
          </ButtonLink>
          <ButtonLink to="/kurslar" size="lg" variant="outline">
            {t('pub.notFound.courses')}
          </ButtonLink>
          <ButtonLink to="/yordam" size="lg" variant="ghost">
            {t('pub.notFound.help')}
          </ButtonLink>
        </div>
      </Container>
    </section>
  )
}
