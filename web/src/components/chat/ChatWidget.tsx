import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { SUPPORT_PHONE, SUPPORT_PHONE_DISPLAY } from '../../../../shared/contact'
import { ApiError, apiGet, apiPost } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { systemText } from '../../lib/chatSystem'
import { loginState, rememberBuy, takeBuy } from '../../lib/returnTo'
import { onChatOpen } from '../../lib/chatBus'
import { Icon } from '../icons/Icon'
import { cx } from '../ui'

type Sender = 'user' | 'ai' | 'operator' | 'system'
type Mode = 'ai' | 'operator'

interface ServerMessage {
  id: number
  sender: Sender
  body: string
}
interface View {
  operator: { online: boolean }
  mode: Mode
  typing: boolean
  waiting: boolean
  messages: ServerMessage[]
}
interface Msg {
  id: number | string
  sender: Sender
  body: string
  /** Tartib: server xabarlarida id, mahalliy xabarlarda oxirgi id dan keyin */
  order: number
}

/** Operator bilan suhbatda yangi xabarlar shu oraliqda so'raladi */
const POLL_OPERATOR_MS = 4000
/** AI rejimida: operator holati va kutilmagan operator xabari uchun */
const POLL_IDLE_MS = 20_000
/** Oyna yopiq turganda o'qilmagan xabar belgisi uchun */
const POLL_CLOSED_MS = 60_000

/** Tizim xabarlari kod sifatida keladi; shu kodlarda telefon raqami ham ko'rsatiladi */
const WITH_PHONE = new Set(['ai_unavailable', 'login_required', 'chat_limit', 'chat_daily_limit'])
/** Server xatosi → chatda ko'rsatiladigan tizim xabari */
const LIMIT_CODES = new Set(['chat_limit', 'chat_daily_limit'])

/**
 * Mehmon brauzerining tasodifiy belgisi: AI savollar limiti butun IP bo'yicha emas, brauzer bo'yicha hisoblanadi
 * (bitta Wi-Fi ortidagi sinfda limit hammaga umumiy bo'lib qolmasin). Shaxsga bog'lanmagan, faqat shu maqsadda ishlatiladi.
 */
function guestClientId(): string | undefined {
  try {
    const KEY = 'edu.chatClient'
    let id = localStorage.getItem(KEY)
    if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')
      localStorage.setItem(KEY, id)
    }
    return id
  } catch {
    return undefined
  }
}

function Dots() {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[0, 150, 300].map((d) => (
        <span key={d} className="size-1 animate-bounce rounded-full bg-current motion-reduce:animate-none" style={{ animationDelay: `${d}ms` }} />
      ))}
    </span>
  )
}

/**
 * Saytning o'ng past burchagida doim turadigan chat.
 * Odatda AI yordamchi javob beradi; "Operator bilan bog'lanish" yoki pullik kurs narxi tugmasi
 * suhbatni operatorga o'tkazadi. Operator holati oynaning yuqori o'ng burchagida ko'rinadi.
 */
export function ChatWidget() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { pathname } = useLocation()
  // Botdagi "operator javob berdi" xabari saytni ?chat=1 bilan ochadi: chat oynasi darhol ko'rinadi
  const [open, setOpen] = useState(() => new URLSearchParams(window.location.search).get('chat') === '1')
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [mode, setMode] = useState<Mode>('ai')
  const [online, setOnline] = useState(false)
  const [typing, setTyping] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [unread, setUnread] = useState(0)
  const [text, setText] = useState('')
  const [pending, setPending] = useState<string | null>(null)
  const lastId = useRef(0)
  const localSeq = useRef(0)
  const list = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const userId = user?.id ?? null
  const lang = i18n.language

  /** Serverdan kelgan holatni qo'llaydi; xabarlar id bo'yicha takrorlanmaydi */
  const apply = useCallback((v: View) => {
    setOnline(v.operator.online)
    setMode(v.mode)
    setTyping(v.typing)
    setWaiting(v.waiting)
    if (v.messages.length === 0) return
    lastId.current = Math.max(lastId.current, ...v.messages.map((m) => m.id))
    setMsgs((prev) => {
      const seen = new Set(prev.map((m) => m.id))
      const fresh = v.messages.filter((m) => !seen.has(m.id)).map((m) => ({ ...m, order: m.id }))
      return fresh.length ? [...prev, ...fresh].sort((a, b) => a.order - b.order) : prev
    })
  }, [])

  /** Faqat shu brauzerda ko'rinadigan xabar (mehmon suhbati, xato yoki eslatma) */
  const pushLocal = useCallback((...items: { sender: Sender; body: string }[]) => {
    setMsgs((prev) => [...prev, ...items.map((m) => ({ ...m, id: `l${++localSeq.current}`, order: lastId.current + localSeq.current / 1000 }))])
  }, [])

  const refresh = useCallback(
    (after = lastId.current) =>
      apiGet<View>(`/chat?after=${after}`)
        .then(apply)
        .catch(() => {}),
    [apply],
  )

  const askOperator = useCallback(
    async (courseId?: number) => {
      if (!userId) {
        // Mehmon: kirgach shu sahifaga qaytadi va (kurs so'ralgan bo'lsa) murojaat o'zi yuboriladi
        if (courseId) rememberBuy(courseId)
        return pushLocal({ sender: 'system', body: 'login_required' })
      }
      try {
        apply(await apiPost<View>('/chat/operator', { courseId, lang }))
      } catch {
        pushLocal({ sender: 'system', body: 'send_failed' })
      }
    },
    [userId, lang, apply, pushLocal],
  )

  // Foydalanuvchi almashsa (kirish/chiqish) suhbat noldan boshlanadi
  useEffect(() => {
    lastId.current = 0
    setMsgs([])
    setMode('ai')
    setTyping(false)
    setWaiting(false)
    setUnread(0)
  }, [userId])

  // Oyna ochiq: holatni yuklash va yangilab turish
  useEffect(() => {
    if (!open) return
    setUnread(0)
    void refresh()
    if (!userId) return
    const timer = setInterval(
      () => {
        if (!document.hidden) void refresh()
      },
      mode === 'operator' ? POLL_OPERATOR_MS : POLL_IDLE_MS,
    )
    return () => clearInterval(timer)
  }, [open, userId, mode, refresh])

  // Oyna yopiq: faqat o'qilmagan operator xabarlari soni
  useEffect(() => {
    if (open || !userId) return
    const check = () => {
      if (document.hidden) return
      apiGet<{ unread: number }>('/chat/unread')
        .then((r) => setUnread(r.unread))
        .catch(() => {})
    }
    check()
    const timer = setInterval(check, POLL_CLOSED_MS)
    return () => clearInterval(timer)
  }, [open, userId])

  // Mehmon narx tugmasini bosib, keyin kirgan: chat ochiladi va o'sha kurs bo'yicha murojaat yuboriladi
  useEffect(() => {
    if (!userId) return
    const courseId = takeBuy()
    if (!courseId) return
    setOpen(true)
    void askOperator(courseId)
  }, [userId, askOperator])

  // Boshqa joydan ochish: masalan, pullik kurs narxi tugmasi
  useEffect(
    () =>
      onChatOpen((detail) => {
        setOpen(true)
        if (detail.courseId) void askOperator(detail.courseId)
      }),
    [askOperator],
  )

  useEffect(() => {
    if (!open) return
    input.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      launcher.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Yangi xabar kelganda ro'yxat pastga suriladi
  useEffect(() => {
    if (open && list.current) list.current.scrollTop = list.current.scrollHeight
  }, [open, msgs, pending, typing, waiting])

  // Adminning o'z "Chatlar" sahifasida oyna ortiqcha
  // Boshqaruv sahifalarida (admin paneli, o'qituvchi studiyasi) tugma jadvaldagi amallarni to'sib qo'yardi: u yerda ko'rsatilmaydi
  if (/^\/(admin|oqituvchi)(\/|$)/.test(pathname)) return null

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const value = text.trim()
    if (!value || pending !== null) return
    setText('')
    setPending(value)
    try {
      if (userId) {
        apply(await apiPost<View>('/chat/messages', { text: value, lang }))
      } else {
        // Mehmon suhbati saqlanmaydi: oldingi savol-javoblar har safar birga yuboriladi
        const history = msgs
          .filter((m) => m.sender === 'user' || m.sender === 'ai')
          .slice(-10)
          .map((m) => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.body }))
        const r = await apiPost<{ reply: { sender: Sender; body: string } }>('/chat/messages', { text: value, history, lang, client: guestClientId() })
        pushLocal({ sender: 'user', body: value }, r.reply)
      }
    } catch (err) {
      setText(value)
      pushLocal({ sender: 'system', body: err instanceof ApiError && LIMIT_CODES.has(err.code) ? err.code : 'send_failed' })
    } finally {
      setPending(null)
      input.current?.focus()
    }
  }

  const backToAi = async () => {
    try {
      apply(await apiPost<View>('/chat/ai'))
    } catch {
      pushLocal({ sender: 'system', body: 'send_failed' })
    }
  }

  const phoneLink = (
    <a href={`tel:${SUPPORT_PHONE}`} className="inline-flex items-center gap-1 font-bold whitespace-nowrap text-brand-700 hover:underline">
      <Icon name="phone" className="size-3.5" />
      {SUPPORT_PHONE_DISPLAY}
    </a>
  )

  const bubble = (m: { id: number | string; sender: Sender; body: string }, faded = false) => {
    if (m.sender === 'system')
      return (
        <li key={m.id} className="mx-auto max-w-[92%] rounded-2xl bg-sand-300/30 px-3 py-2 text-center text-xs leading-relaxed text-ink-300">
          {systemText(t, m.body)}
          {WITH_PHONE.has(m.body) && <span className="mt-1 block">{phoneLink}</span>}
          {m.body === 'login_required' && (
            <Link to="/kirish" state={loginState(pathname)} onClick={() => setOpen(false)} className="mt-1.5 inline-flex h-7 items-center rounded-full bg-brand-500 px-3 text-[11px] font-semibold text-white hover:bg-brand-strong">
              {t('chat.login')}
            </Link>
          )}
        </li>
      )
    const mine = m.sender === 'user'
    return (
      <li key={m.id} className={cx('flex flex-col', mine ? 'items-end' : 'items-start')}>
        {!mine && <span className="mb-0.5 px-1 text-[10px] font-bold tracking-wide text-brand-700 uppercase">{t(`chat.senders.${m.sender}`)}</span>}
        <p
          className={cx(
            'max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap',
            mine ? 'rounded-br-md bg-brand-500 text-white' : m.sender === 'operator' ? 'rounded-bl-md bg-lavender-300/60 text-ink-100' : 'rounded-bl-md bg-ink-800 text-ink-100',
            faded && 'opacity-60',
          )}
        >
          {mine ? m.body : m.body.replace(/\*\*/g, '')}
        </p>
      </li>
    )
  }

  // "Yozmoqda" faqat operator haqiqatan yozayotganda chiqadi; onlayn bo'lib, hali yozmayotgan bo'lsa "javobini kuting"
  const operatorWriting = mode === 'operator' && typing
  const operatorPending = mode === 'operator' && waiting && online && !typing
  const operatorAway = mode === 'operator' && waiting && !online && !typing
  const launcherLabel = open ? t('chat.close') : unread > 0 ? t('chat.openUnread', { count: unread }) : t('chat.open')

  return (
    <div className="print:hidden">
      {open && (
        <section
          id="chat-panel"
          role="dialog"
          aria-label={t('chat.title')}
          className="animate-pop fixed inset-x-3 bottom-[5.25rem] z-40 flex h-[min(30rem,calc(100dvh-7rem))] flex-col overflow-hidden rounded-3xl border border-ink-100/10 bg-ink-900 shadow-pop sm:inset-x-auto sm:right-5 sm:w-[22rem]"
        >
          <header className="bg-brand-gradient flex items-center gap-2.5 px-4 py-3 text-white">
            <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-white/15">
              <Icon name={mode === 'operator' ? 'user' : 'sparkle'} className="size-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm leading-tight font-bold">{t('chat.title')}</h2>
              <p className="truncate text-[11px] text-white/80">{mode === 'operator' ? t('chat.modeOperator') : t('chat.modeAi')}</p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2 py-1 text-[11px] leading-none font-semibold" role="status">
              <span className={cx('size-2 rounded-full', online ? 'bg-emerald-400 shadow-[0_0_0_3px_rgba(52,211,153,0.3)]' : 'bg-white/50')} aria-hidden="true" />
              {online ? t('chat.online') : t('chat.offline')}
            </span>
            <button type="button" onClick={() => setOpen(false)} aria-label={t('chat.close')} className="grid size-7 shrink-0 place-items-center rounded-full text-white/80 transition hover:bg-white/15 hover:text-white">
              <Icon name="close" className="size-4" />
            </button>
          </header>

          <div ref={list} className="flex-1 overflow-y-auto px-3 py-3">
            <ul className="space-y-2.5" role="log" aria-live="polite">
              {bubble({ id: 'hello', sender: 'ai', body: t('chat.greeting') })}
              {msgs.map((m) => bubble(m))}
              {pending !== null && bubble({ id: 'pending', sender: 'user', body: pending }, true)}
            </ul>
            {pending !== null && mode === 'ai' && (
              <p className="mt-2.5 flex items-center gap-2 px-1 text-xs text-ink-500" role="status">
                {t('chat.aiTyping')} <Dots />
              </p>
            )}
            {pending === null && operatorWriting && (
              <p className="mt-2.5 flex items-center gap-2 px-1 text-xs font-semibold text-brand-700" role="status">
                {t('chat.operatorTyping')} <Dots />
              </p>
            )}
            {pending === null && operatorPending && (
              <p className="mt-2.5 px-1 text-xs leading-relaxed text-ink-500" role="status">
                {t('chat.operatorPending')}
              </p>
            )}
            {pending === null && operatorAway && (
              <p className="mt-2.5 px-1 text-xs leading-relaxed text-ink-500" role="status">
                {t('chat.operatorAway')} {phoneLink}
              </p>
            )}
          </div>

          <div className="border-t border-ink-100/8 px-3 pt-2.5 pb-2">
            <form onSubmit={send} className="flex items-center gap-2">
              <input
                ref={input}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={1000}
                placeholder={t('chat.placeholder')}
                aria-label={t('chat.placeholder')}
                className="h-10 min-w-0 flex-1 rounded-full border border-ink-100/12 bg-ink-950 px-4 text-sm text-ink-100 transition placeholder:text-ink-500 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!text.trim() || pending !== null}
                aria-label={t('chat.send')}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-500 text-white transition hover:bg-brand-strong disabled:opacity-40"
              >
                <Icon name="send" className="size-[18px]" />
              </button>
            </form>
            <div className="mt-1.5 flex items-center justify-between gap-2 px-1">
              {mode === 'operator' ? (
                <button type="button" onClick={() => void backToAi()} className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline">
                  <Icon name="sparkle" className="size-3.5" />
                  {t('chat.toAi')}
                </button>
              ) : (
                <button type="button" onClick={() => void askOperator()} className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline">
                  <Icon name="user" className="size-3.5" />
                  {t('chat.toOperator')}
                </button>
              )}
              {mode === 'ai' && <span className="truncate text-[10px] text-ink-500">{t('chat.aiNote')}</span>}
            </div>
          </div>
        </section>
      )}

      <button
        ref={launcher}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="chat-panel"
        aria-label={launcherLabel}
        title={launcherLabel}
        className="bg-brand-gradient fixed right-4 bottom-4 z-40 grid size-14 place-items-center rounded-full text-white shadow-pop transition hover:scale-105 motion-reduce:transition-none motion-reduce:hover:scale-100 sm:right-5 sm:bottom-5"
      >
        <Icon name={open ? 'close' : 'chat'} className="size-6" />
        {!open && unread > 0 && (
          <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-700 px-1 text-[11px] leading-none font-bold text-white ring-2 ring-ink-950">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
    </div>
  )
}
