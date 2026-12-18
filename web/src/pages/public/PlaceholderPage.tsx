import { useTranslation } from 'react-i18next'
import { PageHeader } from '../../components/layout/PageHeader'
import { ButtonLink, Container, EmptyState } from '../../components/ui'

export function PlaceholderPage({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation()
  return (
    <>
      <PageHeader crumbs={[{ label: t(titleKey) }]} title={t(titleKey)} />
      <Container className="py-14">
        <EmptyState
          icon="clock"
          title={t('soon')}
          action={
            <ButtonLink to="/" variant="outline">
              {t('notFound.back')}
            </ButtonLink>
          }
        />
      </Container>
    </>
  )
}
