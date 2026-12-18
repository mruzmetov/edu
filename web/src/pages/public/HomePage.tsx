import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BannerCarousel } from '../../components/home/BannerCarousel'
import { CategoryMarquee } from '../../components/home/CategoryMarquee'
import { ArrowIcon } from '../../components/icons/ArrowIcon'
import { useBanners } from '../../lib/useBanners'

export function HomePage() {
  const { t } = useTranslation()
  const banners = useBanners('hero')

  const stats = [
    { value: '4.8', label: t('stats.rating'), star: true },
    { value: '140+', label: t('stats.courses') },
    { value: '12 000+', label: t('stats.students') },
    { value: 'QR', label: t('stats.qr') },
  ]

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute top-0 left-1/3 h-[480px] w-[640px] rounded-full bg-rose-300/30 blur-[120px]" />
        <div className="pointer-events-none absolute right-0 bottom-0 h-[360px] w-[520px] rounded-full bg-lavender-300/35 blur-[120px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 lg:grid-cols-[1.1fr_1fr] lg:py-24">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-600">
              <span className="size-1.5 rounded-full bg-brand-400" />
              {t('hero.eyebrow')}
            </p>
            <h1 className="mt-6 text-5xl leading-[1.02] font-extrabold tracking-tight text-ink-100 sm:text-6xl xl:text-7xl">
              {t('hero.line1')}
              <br />
              {t('hero.line2')}
              <br />
              {t('hero.line3')}
            </h1>
            <p className="mt-6 max-w-lg text-base leading-relaxed text-ink-300">{t('hero.lead')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/kirish"
                className="flex items-center gap-3 rounded-full bg-brand-500 py-2 pr-2 pl-5 text-sm font-bold tracking-wide text-white uppercase shadow-lg shadow-brand-500/25 transition hover:bg-brand-400"
              >
                {t('hero.start')}
                <span className="grid size-7 place-items-center rounded-full bg-white/20"><ArrowIcon /></span>
              </Link>
              <Link
                to="/kurslar"
                className="flex items-center gap-3 rounded-full border border-ink-100/25 py-2 pr-2 pl-5 text-sm font-bold tracking-wide text-ink-100 uppercase transition hover:border-brand-400"
              >
                {t('hero.browse')}
                <span className="grid size-7 place-items-center rounded-full bg-brand-500 text-white"><ArrowIcon /></span>
              </Link>
            </div>
            <dl className="mt-12 grid grid-cols-2 gap-6 sm:grid-cols-4">
              {stats.map((s) => (
                <div key={s.label}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="text-xl font-extrabold text-ink-100">
                    {s.star && <span className="mr-1 text-sand-500">★</span>}
                    {s.value}
                  </dd>
                  <dd className="mt-1 text-xs text-ink-500">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <BannerCarousel banners={banners} className="min-h-[380px] lg:min-h-[460px]" />
        </div>
      </section>
      <CategoryMarquee />
    </>
  )
}
