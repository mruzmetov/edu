import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/icons/Icon'
import { PageHeader } from '../../components/layout/PageHeader'
import { CtaBand, ctaGhostClass } from '../../components/public/CtaBand'
import { DirectionCard, useDirections } from '../../components/public/DirectionCard'
import { ButtonLink, Container } from '../../components/ui'

/** /yonalishlar: barcha yo'nalishlar (kategoriyalar) kartochkalari */
export function DirectionsPage() {
  const { t } = useTranslation()
  const directions = useDirections()

  return (
    <>
      <PageHeader crumbs={[{ label: t('nav.directions') }]} eyebrow={t('pub.directions.eyebrow')} title={t('nav.directions')} lead={t('pub.directions.lead')} />

      <Container className="py-12">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {directions.map((d) => (
            <li key={d.name} className={d.highlight ? 'sm:col-span-2' : undefined}>
              <DirectionCard direction={d} />
            </li>
          ))}
        </ul>
      </Container>

      <Container className="pb-20">
        <CtaBand title={t('pub.directions.ctaTitle')} text={t('pub.directions.ctaText')}>
          <ButtonLink to="/kurslar" variant="light" size="lg">
            {t('pub.common.allCourses')}
            <Icon name="arrowRight" className="size-4" />
          </ButtonLink>
          <Link to="/qanday-ishlaydi" className={ctaGhostClass}>
            {t('pub.common.howItWorks')}
          </Link>
        </CtaBand>
      </Container>
    </>
  )
}
