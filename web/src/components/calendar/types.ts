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
export const KIND_COLORS: Record<string, string> = {
  live: '#1F7A52', // zumrad
  consultation: '#B03A6F', // atirgul
  deadline: '#9A6508', // amber
  announcement: '#6A3DC8', // binafsha (brand-500)
  event: '#A0359B', // olxo'ri / orxideya
  lab: '#B23C0B', // terrakota (laboratoriya muddati)
}

/** Rangning shaffof foni (chip va kartochkalar uchun) */
export function kindTint(color: string, percent = 14): string {
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`
}
