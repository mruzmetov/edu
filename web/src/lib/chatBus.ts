/** Sahifaning istalgan joyidan chat oynasini ochish (masalan, pullik kurs narxi tugmasi) */
export interface ChatOpenDetail {
  /** Berilsa: shu kursni sotib olish bo'yicha operatorga murojaat yuboriladi */
  courseId?: number
}

const EVENT = 'edu:chat'

export function openChat(detail: ChatOpenDetail = {}) {
  window.dispatchEvent(new CustomEvent<ChatOpenDetail>(EVENT, { detail }))
}

export function onChatOpen(handler: (detail: ChatOpenDetail) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<ChatOpenDetail>).detail ?? {})
  window.addEventListener(EVENT, listener)
  return () => window.removeEventListener(EVENT, listener)
}
