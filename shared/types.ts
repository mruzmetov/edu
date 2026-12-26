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

export interface PublicUser {
  id: number
  firstName: string
  lastName: string | null
  username: string | null
  role: Exclude<Role, 'guest'>
  locale: Locale
  /** Telegram profil rasmi; yo'q bo'lsa null */
  avatarUrl?: string | null
}
