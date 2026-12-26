import type { TFunction } from 'i18next'

/**
 * Chatdagi tizim xabari kodi → ko'rsatiladigan matn.
 * Kod bilan birga qo'shimcha ma'lumot kelishi mumkin: "access_granted:<kurs nomi>".
 */
export function systemText(t: TFunction, body: string): string {
  const i = body.indexOf(':')
  const code = i < 0 ? body : body.slice(0, i)
  const arg = i < 0 ? '' : body.slice(i + 1)
  if (code === 'access_granted' && arg) return t('chat.system.access_granted_course', { course: arg })
  return t(`chat.system.${code}`, { defaultValue: body })
}
