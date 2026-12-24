import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { timeHM } from '../../lib/dates'
import { formatSum } from '../../../../shared/money'
import { apiGet, apiPost } from '../../lib/api'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Avatar, Badge, Button as UiButton, EmptyState, ErrorNote, cx } from '../../components/ui'
import { Icon } from '../../components/icons/Icon'
import { systemText as systemTextOf } from '../../lib/chatSystem'
import { ListSkeleton, Toggle, errorMessage, formatDate } from './ui'
import { GrantModal } from './AccessGrant'

type Sender = 'user' | 'ai' | 'operator' | 'system'

interface Thread {
  id: number
  mode: 'ai' | 'operator'
  unread: number
  updatedAt: string
  user: { id: number; name: string; username: string | null; avatarUrl: string | null }
  course: { id: number; title: string; price: number; enrolled: boolean } | null
  last: { sender: Sender; body: string } | null
}
interface Operator {
  online: boolean
  manual: boolean
  manualUntil?: string | null
  panel: boolean
}
interface Message {
  id: number
  sender: Sender
  body: string
  at: string
}

/** Ro'yxat shu oraliqda yangilanadi; shu so'rov operatorni "onlayn" qilib ham turadi */
const LIST_MS = 5000
const THREAD_MS = 4000
/** "Yozmoqda" belgisi shundan tez-tez yuborilmaydi */
const TYPING_MS = 4000

/** Admin: saytdagi chatdan kelgan murojaatlar va ularga javob */
/** Suhbatlar ro'yxati: bir martada ko'rsatiladigan son (server: PAGE_THREADS) */
const PAGE = 100

export function AdminChatsPage() {
  const { t, i18n } = useTranslation()
  const [threads, setThreads] = useState<Thread[] | null>(null)
  // Qidiruv (yozish to'xtagach yuboriladi) va ro'yxat uzunligi
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [hasMore, setHasMore] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim())
      setLimit(PAGE)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])
  const [operator, setOperator] = useState<Operator | null>(null)
  const [error, setError] = useState<unknown>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [confirmGrant, setConfirmGrant] = useState(false)
  const lastId = useRef(0)
  const typedAt = useRef(0)
  const list = useRef<HTMLDivElement>(null)

  const loadThreads = useCallback(
    () =>
      apiGet<{ operator: Operator; threads: Thread[]; hasMore?: boolean }>(`/admin/chat/threads?limit=${limit}${query ? `&q=${encodeURIComponent(query)}` : ''}`)
        .then((r) => {
          setThreads(r.threads)
          setHasMore(!!r.hasMore)
          setOperator(r.operator)
          setError(null)
        })
        .catch(setError),
    [limit, query],
  )

  const loadMessages = useCallback((id: number) => {
    apiGet<{ messages: Message[] }>(`/admin/chat/threads/${id}?after=${lastId.current}`)
      .then((r) => {
        if (r.messages.length === 0) return
        lastId.current = Math.max(lastId.current, ...r.messages.map((m) => m.id))
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id))
          return [...prev, ...r.messages.filter((m) => !seen.has(m.id))]
        })
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    void loadThreads()
    const timer = setInterval(() => {
      if (!document.hidden) void loadThreads()
    }, LIST_MS)
    return () => clearInterval(timer)
  }, [loadThreads])

  useEffect(() => {
    lastId.current = 0
    setMessages([])
    setText('')
    setConfirmGrant(false)
    if (activeId == null) return
    loadMessages(activeId)
    const timer = setInterval(() => {
      if (!document.hidden) loadMessages(activeId)
    }, THREAD_MS)
    return () => clearInterval(timer)
  }, [activeId, loadMessages])

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [messages])

  const active = threads?.find((x) => x.id === activeId) ?? null
  const systemText = (code: string) => systemTextOf(t, code)
  const preview = (th: Thread) => (th.last ? (th.last.sender === 'system' ? systemText(th.last.body) : th.last.body) : '')

  const act = async (path: string, body?: unknown) => {
    try {
      await apiPost(path, body)
      setError(null)
    } catch (e) {
      setError(e)
    }
    if (activeId != null) loadMessages(activeId)
    void loadThreads()
  }

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const value = text.trim()
    if (!value || activeId == null || sending) return
    setSending(true)
    setText('')
    await act(`/admin/chat/threads/${activeId}/messages`, { text: value })
    setSending(false)
  }

  const onType = (value: string) => {
    setText(value)
    if (activeId == null || !value || Date.now() - typedAt.current < TYPING_MS) return
    typedAt.current = Date.now()
    void apiPost(`/admin/chat/threads/${activeId}/typing`).catch(() => {})
  }

  const setManual = async (on: boolean) => {
    try {
      const r = await apiPost<{ operator: Operator }>('/admin/chat/status', { online: on })
      setOperator(r.operator)
    } catch (e) {
      setError(e)
    }
  }

  const waitingCount = threads?.filter((x) => x.unread > 0).length ?? 0

  return (
    <div className="space-y-5">
      <PanelPageHeader
        eyebrow={t('adminUi.groups.access')}
        title={t('admin.nav.chats')}
        subtitle={t('adminUi.chat.subtitle')}
        actions={
          operator && (
            <Badge tone={operator.online ? 'success' : 'neutral'} className="normal-case tracking-normal">
              <span className={cx('size-1.5 rounded-full', operator.online ? 'bg-emerald-500' : 'bg-ink-500')} aria-hidden="true" />
              {operator.online ? t('adminUi.chat.statusOn') : t('adminUi.chat.statusOff')}
            </Badge>
          )
        }
      />

      {operator && (
        <div className="rounded-3xl border border-ink-100/8 bg-ink-900 px-5 py-3.5 shadow-card">
          <Toggle checked={operator.manual} onChange={(v) => void setManual(v)} label={t('adminUi.chat.stayOnline')} />
          <p className="mt-1 pl-[26px] text-xs leading-relaxed text-ink-500">
            {t('adminUi.chat.stayOnlineHint')}
            {operator.manual && operator.manualUntil && <span className="font-semibold text-ink-300"> {t('adminUi.chat.stayOnlineUntil', { time: timeHM(operator.manualUntil) })}</span>}
          </p>
        </div>
      )}

      {error != null && <ErrorNote>{errorMessage(error)}</ErrorNote>}

      {!threads ? (
        <ListSkeleton rows={4} />
      ) : threads.length === 0 && !query ? (
        <EmptyState icon="chat" title={t('adminUi.chat.empty')} text={t('adminUi.chat.emptyText')} />
      ) : (
        <div className="grid gap-4 lg:h-[calc(100dvh-21rem)] lg:min-h-[26rem] lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* Suhbatlar ro'yxati (telefonda suhbat ochilganda yashirinadi) */}
          <div className={cx('flex-col overflow-hidden rounded-3xl border border-ink-100/8 bg-ink-900 shadow-card', active ? 'hidden lg:flex' : 'flex')}>
            <p className="border-b border-ink-100/8 px-4 py-3 text-xs font-bold tracking-wide text-ink-500 uppercase">
              {t('adminUi.common.total', { count: threads.length })}
              {waitingCount > 0 && <span className="text-rose-700"> · {t('adminUi.chat.waitingCount', { count: waitingCount })}</span>}
            </p>
            <div className="relative border-b border-ink-100/8 p-2">
              <Icon name="search" className="pointer-events-none absolute top-1/2 left-5 size-4 -translate-y-1/2 text-ink-500" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('adminUi.chat.search')}
                aria-label={t('adminUi.chat.search')}
                className="h-10 w-full rounded-2xl border border-ink-100/10 bg-ink-950 pr-3 pl-9 text-sm text-ink-100 outline-none placeholder:text-ink-500 focus:border-brand-400"
              />
            </div>
            <ul className="flex-1 overflow-y-auto p-2">
              {threads.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-500">{t('adminUi.chat.noMatch')}</li>}
              {threads.map((th) => (
                <li key={th.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(th.id)}
                    aria-current={th.id === activeId}
                    className={cx('flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-brand-50', th.id === activeId && 'bg-brand-50')}
                  >
                    <Avatar name={th.user.name} src={th.user.avatarUrl} className="size-10 text-sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-ink-100">{th.user.name}</span>
                        {th.mode === 'operator' && <span className="size-2 shrink-0 rounded-full bg-sand-500" title={t('adminUi.chat.waiting')} />}
                      </span>
                      <span className={cx('block truncate text-xs', th.unread > 0 ? 'font-semibold text-ink-100' : 'text-ink-500')}>{preview(th)}</span>
                      {th.course && <span className="mt-0.5 block truncate text-[11px] font-semibold text-brand-700">{th.course.title}</span>}
                    </span>
                    {th.unread > 0 && (
                      <span className="mt-1 grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-rose-700 px-1 text-[11px] font-bold text-white">{th.unread > 9 ? '9+' : th.unread}</span>
                    )}
                  </button>
                </li>
              ))}
              {hasMore && (
                <li className="p-2">
                  <UiButton size="sm" variant="soft" block onClick={() => setLimit((n) => n + PAGE)}>
                    {t('adminUi.chat.more')}
                  </UiButton>
                </li>
              )}
            </ul>
          </div>

          {/* Tanlangan suhbat */}
          <div className={cx('min-h-[26rem] flex-col overflow-hidden rounded-3xl border border-ink-100/8 bg-ink-900 shadow-card', active ? 'flex' : 'hidden lg:flex')}>
            {!active ? (
              <EmptyState icon="chat" title={t('adminUi.chat.pick')} className="m-auto border-0 shadow-none" />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3 border-b border-ink-100/8 px-4 py-3">
                  <button type="button" onClick={() => setActiveId(null)} aria-label={t('adminUi.chat.back')} className="grid size-8 place-items-center rounded-full text-ink-500 hover:bg-ink-800 lg:hidden">
                    <Icon name="chevronLeft" className="size-4" />
                  </button>
                  <Avatar name={active.user.name} src={active.user.avatarUrl} className="size-10 text-sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink-100">{active.user.name}</p>
                    <p className="truncate text-xs text-ink-500">
                      {active.user.username ? `@${active.user.username} · ` : ''}
                      {active.mode === 'operator' ? t('adminUi.chat.waiting') : t('adminUi.chat.withAi')}
                    </p>
                  </div>
                  <UiButton size="sm" variant="soft" onClick={() => setConfirmGrant(true)}>
                    <Icon name="lock" className="size-3.5" />
                    {t('adminUi.chat.grant')}
                  </UiButton>
                  {active.mode === 'operator' && (
                    <UiButton size="sm" variant="outline" onClick={() => void act(`/admin/chat/threads/${active.id}/close`)}>
                      <Icon name="check" className="size-3.5" />
                      {t('adminUi.chat.close')}
                    </UiButton>
                  )}
                </div>

                {active.course && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-ink-100/8 bg-ink-950/70 px-4 py-2.5 text-sm">
                    <Icon name="book" className="size-4 text-brand-500" />
                    <span className="min-w-0 flex-1 truncate font-semibold text-ink-100">
                      {active.course.title}
                      {active.course.price > 0 && <span className="font-normal text-ink-500"> · {formatSum(active.course.price, i18n.language)}</span>}
                    </span>
                    {active.course.enrolled ? (
                      <Badge tone="success" className="normal-case tracking-normal">
                        <Icon name="check" className="size-3.5" />
                        {t('adminUi.chat.enrolled')}
                      </Badge>
                    ) : (
                      <span className="text-xs text-ink-500">{t('adminUi.chat.askedHint')}</span>
                    )}
                  </div>
                )}

                <div ref={list} className="flex-1 overflow-y-auto px-4 py-4">
                  <ul className="space-y-2.5" role="log" aria-live="polite">
                    {messages.map((m) =>
                      m.sender === 'system' ? (
                        <li key={m.id} className="mx-auto max-w-[80%] rounded-2xl bg-sand-300/30 px-3 py-1.5 text-center text-xs text-ink-300">
                          {systemText(m.body)}
                        </li>
                      ) : (
                        <li key={m.id} className={cx('flex flex-col', m.sender === 'operator' ? 'items-end' : 'items-start')}>
                          <span className="mb-0.5 px-1 text-[10px] font-bold tracking-wide text-ink-500 uppercase">
                            {m.sender === 'user' ? active.user.name : t(`chat.senders.${m.sender}`)} · {formatDate(m.at)}
                          </span>
                          <p
                            className={cx(
                              'max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap',
                              m.sender === 'operator' ? 'rounded-br-md bg-brand-500 text-white' : m.sender === 'ai' ? 'rounded-bl-md border border-dashed border-ink-100/15 text-ink-300' : 'rounded-bl-md bg-ink-800 text-ink-100',
                            )}
                          >
                            {m.body}
                          </p>
                        </li>
                      ),
                    )}
                  </ul>
                </div>

                <form onSubmit={send} className="flex items-center gap-2 border-t border-ink-100/8 px-4 py-3">
                  <input
                    value={text}
                    onChange={(e) => onType(e.target.value)}
                    maxLength={1000}
                    placeholder={t('adminUi.chat.reply')}
                    aria-label={t('adminUi.chat.reply')}
                    className="h-10 min-w-0 flex-1 rounded-full border border-ink-100/12 bg-ink-950 px-4 text-sm text-ink-100 placeholder:text-ink-500 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 focus:outline-none"
                  />
                  <UiButton type="submit" disabled={!text.trim() || sending}>
                    <Icon name="send" className="size-4" />
                    {t('chat.send')}
                  </UiButton>
                </form>
              </>
            )}
          </div>
        </div>
      )}
      {confirmGrant && active && (
        <GrantModal
          userName={active.user.name}
          asked={active.course && !active.course.enrolled ? { id: active.course.id, title: active.course.title } : null}
          endpoint={`/admin/chat/threads/${active.id}/grant`}
          onClose={() => setConfirmGrant(false)}
          onDone={() => {
            setConfirmGrant(false)
            setError(null)
            loadMessages(active.id)
            void loadThreads()
          }}
        />
      )}
    </div>
  )
}
