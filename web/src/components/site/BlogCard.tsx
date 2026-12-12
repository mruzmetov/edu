import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { formatDate } from '../../lib/format'
import { LuArrowRight } from 'react-icons/lu'

export interface BlogPostSummary {
  id: number
  slug: string
  title: string
  excerpt: string | null
  coverUrl: string | null
  tag: string
  publishedAt: string
}

const TAG_TONE: Record<string, string> = {
  yangilik: 'from-lavender-300 to-rose-300/60',
  yangilanish: 'from-brand-100 to-lavender-300',
  maqola: 'from-sand-300 to-rose-300/50',
}

export function BlogCard({ p }: { p: BlogPostSummary }) {
  const { t, i18n } = useTranslation()
  return (
    <Link to={`/blog/${p.slug}`} className="group flex flex-col overflow-hidden rounded-3xl border border-ink-100/10 bg-ink-900 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-500/10">
      <div className={`relative aspect-[16/9] bg-gradient-to-br ${TAG_TONE[p.tag] ?? TAG_TONE.yangilik}`}>
        {p.coverUrl && <img src={p.coverUrl} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" />}
        <span className="absolute top-3 left-3 rounded-full bg-ink-900/90 px-3 py-1 text-[11px] font-bold tracking-wide text-brand-600 uppercase">{t(`blog.tags.${p.tag}`)}</span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <time className="text-xs text-ink-500" dateTime={p.publishedAt}>
          {formatDate(p.publishedAt, i18n.language)}
        </time>
        <h3 className="mt-2 text-lg leading-snug font-bold text-ink-100 group-hover:text-brand-600">{p.title}</h3>
        {p.excerpt && <p className="mt-2 line-clamp-3 text-sm text-ink-300">{p.excerpt}</p>}
        <span className="mt-auto pt-4 text-sm font-semibold text-brand-600">{t('blog.readMore')} <LuArrowRight className="inline-block size-4 align-[-0.2em]" aria-hidden="true" /></span>
      </div>
    </Link>
  )
}
