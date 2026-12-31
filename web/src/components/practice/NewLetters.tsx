import { isNewLetter } from '../../../../shared/alphabet'

/** So'zdagi yangi harflarni ajratib ko'rsatadi */
export function NewLetters({ text }: { text: string }) {
  return (
    <>
      {[...text].map((c, i) =>
        isNewLetter(c) ? (
          <mark key={i} className="rounded bg-sand-300/60 px-0.5 text-brand-700">
            {c}
          </mark>
        ) : (
          c
        ),
      )}
    </>
  )
}
