import { ICON_CHOICES } from '../lib/icons'

/** Admin formalarida ikonka tanlash (kalit bazaga saqlanadi). */
export function IconPicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {Object.entries(ICON_CHOICES).map(([key, Icon]) => (
        <button
          key={key}
          type="button"
          title={key}
          aria-label={key}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`grid size-10 place-items-center rounded-xl border transition ${value === key ? 'border-brand-500 bg-brand-500 text-white' : 'border-ink-100/10 bg-ink-800 text-ink-300 hover:text-brand-600'}`}
        >
          <Icon className="size-5" />
        </button>
      ))}
    </div>
  )
}
