export type Locale = 'uz' | 'ru'
export type Role = 'guest' | 'student' | 'teacher' | 'admin'

export interface Banner {
  id: number
  badge: string | null
  title: string
  subtitle: string | null
  cta: string | null
  linkUrl: string | null
  imageUrl: string | null
}
