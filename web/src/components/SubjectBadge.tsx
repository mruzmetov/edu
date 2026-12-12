import { subjectIcon } from '../lib/icons'

/** Attestatsiya fani ikonkasi (palitra fonida). */
export function SubjectBadge({ slug, icon, size = 'md' }: { slug: string; icon?: string | null; size?: 'md' | 'lg' }) {
  const Icon = subjectIcon(slug, icon)
  const box = size === 'lg' ? 'size-16 rounded-2xl' : 'size-12 rounded-xl'
  return (
    <span className={`grid shrink-0 place-items-center bg-brand-500/10 text-brand-600 ${box}`} aria-hidden="true">
      <Icon className={size === 'lg' ? 'size-8' : 'size-6'} />
    </span>
  )
}
