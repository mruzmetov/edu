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

/** Dizayndagi turlar ranglari (qorong'i fonga moslangan) */
export const KIND_COLORS: Record<string, string> = {
  live: '#2F9E6A',
  consultation: '#C2417A',
  deadline: '#E8742F',
  announcement: '#8B74EC',
  event: '#6B7BD6',
  lab: '#C94E0A',
}
