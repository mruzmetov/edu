export interface CalEvent {
  id: number
  title: string
  description: string | null
  kind: 'live' | 'consultation' | 'deadline' | 'announcement' | 'event'
  startsAt: string
  endsAt: string | null
  allDay: boolean
  locationUrl: string | null
  audience: string
  course: { id: number; title: string; slug: string } | null
  canEdit: boolean
}

export interface Deadline {
  labId: number
  title: string
  dueAt: string
  course: { title: string; slug: string }
  done: boolean
}

export interface CalData {
  role: 'student' | 'teacher' | 'admin'
  events: CalEvent[]
  deadlines: Deadline[]
  daily: Record<string, Record<string, number>>
  enrollments: { day: string; at: string; name: string; course: string; slug: string }[]
}

/**
 * Tur ranglari (oq/lilak fonda o'qiladigan to'q tonlar, ko'k ishlatilmaydi).
 * Har biri alohida rang oilasida: zumrad, atirgul, amber, binafsha, olxo'ri (plum), terrakota.
 */
/** Tadbir turlari ranglari: qiymatlar index.css da (--kind-*), qorong'i rejimda ochroq tuslarga almashadi */
export const KIND_COLORS: Record<string, string> = {
  live: 'var(--kind-live)', // zumrad
  consultation: 'var(--kind-consultation)', // atirgul
  deadline: 'var(--kind-deadline)', // amber
  announcement: 'var(--kind-announcement)', // binafsha
  event: 'var(--kind-event)', // orxideya
  lab: 'var(--kind-lab)', // terrakota (laboratoriya muddati)
}

/** Rangning shaffof foni (chip va kartochkalar uchun) */
export function kindTint(color: string, percent = 14): string {
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`
}
