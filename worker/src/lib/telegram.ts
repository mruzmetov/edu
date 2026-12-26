/** Telegram Bot API dan kelgan update ning bizga kerakli qismi */
export interface TgUpdate {
  update_id: number
  message?: {
    message_id: number
    text?: string
    /** Admin bot xabariga "reply" qilganda: javob saytdagi chatga yo'naltiriladi */
    reply_to_message?: { message_id: number }
    chat: { id: number; type: string }
    from?: { id: number; is_bot: boolean; first_name: string; last_name?: string; username?: string; language_code?: string }
  }
}

export type BotLocale = 'uz' | 'ru'

/** Telegram ilovasi tili bo'yicha: rus tilida bo'lsa ru, aks holda uz */
export function botLocale(languageCode: string | undefined): BotLocale {
  return languageCode === 'ru' ? 'ru' : 'uz'
}

/** "/start <param>" dan parametrni ajratib oladi */
export function parseStartParam(text: string | undefined): string | null {
  if (!text) return null
  const m = /^\/start(?:@\w+)?\s+([A-Za-z0-9_-]{16,64})\s*$/.exec(text.trim())
  return m ? m[1] : null
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Parametrsiz bot buyruqlari. /admin ataylab yo'q: adminlar faqat ADMIN_TELEGRAM_IDS yoki admin paneli orqali tayinlanadi */
export type BotCommand = 'id' | 'stop' | 'resume' | 'help' | 'online' | 'offline'

export function parseCommand(text: string | undefined): BotCommand | null {
  if (!text) return null
  const m = /^\/(id|myid|stop|resume|help|online|offline)(?:@\w+)?\s*$/.exec(text.trim())
  if (!m) return null
  return m[1] === 'myid' ? 'id' : (m[1] as BotCommand)
}

export function isIdCommand(text: string | undefined): boolean {
  return parseCommand(text) === 'id'
}
