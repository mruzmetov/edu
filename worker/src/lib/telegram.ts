/** Telegram Bot API dan kelgan update ning bizga kerakli qismi */
export interface TgUpdate {
  update_id: number
  message?: {
    message_id: number
    text?: string
    chat: { id: number; type: string }
    from?: { id: number; is_bot: boolean; first_name: string; last_name?: string; username?: string; language_code?: string }
  }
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

/** "/admin <maxfiy so'z>" buyrug'idan maxfiy so'zni ajratadi */
export function parseAdminClaim(text: string | undefined): string | null {
  if (!text) return null
  const m = /^\/admin(?:@\w+)?\s+(\S{8,128})\s*$/.exec(text.trim())
  return m ? m[1] : null
}

export function isIdCommand(text: string | undefined): boolean {
  return !!text && /^\/(id|myid)(?:@\w+)?\s*$/.test(text.trim())
}
