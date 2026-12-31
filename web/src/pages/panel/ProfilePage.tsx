import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ApiError, apiDelete, apiPost, apiPut } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { useApi } from '../../lib/useApi'
import { setLocale, SUPPORTED_LOCALES, type Locale } from '../../i18n'
import { fullDay } from '../../lib/dates'
import { SUPPORT_BOT, SUPPORT_BOT_URL } from '../../../../shared/contact'
import { PanelPageHeader } from '../../components/layout/PanelPageHeader'
import { Icon } from '../../components/icons/Icon'
import { Avatar, Button, ButtonAnchor, Card, CardHeader, ErrorNote, Field, Input, Skeleton, Toggle, cx } from '../../components/ui'

interface Profile {
  firstName: string
  lastName: string | null
  username: string | null
  locale: Locale
  role: 'student' | 'teacher' | 'admin'
  remindersOff: boolean
  sessions: number
  createdAt: string
  canDelete: boolean
}

type Note = { ok: boolean; text: string } | null

function Status({ note }: { note: Note }) {
  if (!note) return null
  return (
    <p role="status" className={cx('text-sm font-medium', note.ok ? 'text-emerald-700' : 'text-red-700')}>
      {note.text}
    </p>
  )
}

/** Profil: ism, til, Telegram eslatmalari, boshqa qurilmalardan chiqish va hisobni o'chirish */
export function ProfilePage() {
  const { t, i18n } = useTranslation()
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const { data, error, setData } = useApi<{ profile: Profile }>('/auth/profile')
  const profile = data?.profile

  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [nameNote, setNameNote] = useState<Note>(null)
  const [remNote, setRemNote] = useState<Note>(null)
  const [sessNote, setSessNote] = useState<Note>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [word, setWord] = useState('')
  const [delErr, setDelErr] = useState<string | null>(null)

  useEffect(() => {
    if (!profile) return
    setFirst(profile.firstName)
    setLast(profile.lastName ?? '')
  }, [profile?.firstName, profile?.lastName]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <ErrorNote>{t('errors.generic')}</ErrorNote>
  if (!profile || !user)
    return (
      <div className="space-y-6 px-5 py-8 lg:px-10" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-56 rounded-3xl" />
        <Skeleton className="h-40 rounded-3xl" />
      </div>
    )

  const patch = (p: Partial<Profile>) => setData((d) => (d ? { profile: { ...d.profile, ...p } } : d))
  const fail = (e: unknown, key = 'errors.generic') => ({ ok: false, text: t(e instanceof ApiError && e.code === 'invalid_name' ? 'learnUi.profile.nameInvalid' : key) })
  const changed = first.trim() !== profile.firstName || last.trim() !== (profile.lastName ?? '')

  const saveName = async (e: FormEvent) => {
    e.preventDefault()
    setBusy('name')
    setNameNote(null)
    try {
      const r = await apiPut<{ firstName: string; lastName: string | null }>('/auth/profile', { firstName: first, lastName: last })
      patch(r)
      setUser({ ...user, firstName: r.firstName, lastName: r.lastName })
      setNameNote({ ok: true, text: t('learnUi.profile.saved') })
    } catch (err) {
      setNameNote(fail(err))
    } finally {
      setBusy(null)
    }
  }

  const setReminders = async (on: boolean) => {
    setBusy('rem')
    setRemNote(null)
    try {
      const r = await apiPost<{ remindersOff: boolean }>('/auth/reminders', { off: !on })
      patch({ remindersOff: r.remindersOff })
      setRemNote({ ok: true, text: t(r.remindersOff ? 'learnUi.profile.remindersOffNote' : 'learnUi.profile.remindersOnNote') })
    } catch (err) {
      setRemNote(fail(err))
    } finally {
      setBusy(null)
    }
  }

  const closeOthers = async () => {
    setBusy('sess')
    setSessNote(null)
    try {
      const r = await apiPost<{ closed: number }>('/auth/sessions/revoke-others')
      patch({ sessions: 1 })
      setSessNote({ ok: true, text: t('learnUi.profile.sessionsClosed', { count: r.closed }) })
    } catch (err) {
      setSessNote(fail(err))
    } finally {
      setBusy(null)
    }
  }

  // Tasdiq so'zi tanlangan tilda yoziladi; serverga doim bir xil belgi yuboriladi
  const confirmWord = t('learnUi.profile.deleteWord')
  const remove = async () => {
    setBusy('del')
    setDelErr(null)
    try {
      await apiDelete('/auth/account', { confirm: 'DELETE' })
      setUser(null)
      navigate('/', { replace: true })
    } catch {
      setDelErr(t('errors.generic'))
      setBusy(null)
    }
  }

  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ')

  return (
    <div className="space-y-6 px-5 py-8 lg:px-10">
      <PanelPageHeader eyebrow={t('user.dashboard')} title={t('learnUi.profile.title')} subtitle={t('learnUi.profile.subtitle')} />

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card data-reveal="soft">
          <div className="flex items-center gap-4">
            <Avatar name={fullName} src={user.avatarUrl} className="size-14 text-lg" />
            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-ink-100">{fullName}</p>
              <p className="truncate text-sm text-ink-500">
                {profile.username ? `@${profile.username} · ` : ''}
                {t(`user.roles.${profile.role}`)} · {t('learnUi.profile.since', { date: fullDay(profile.createdAt.slice(0, 10), i18n.language) })}
              </p>
            </div>
          </div>
          <form onSubmit={saveName} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('learnUi.profile.firstName')}>
                <Input value={first} onChange={(e) => setFirst(e.target.value)} maxLength={60} required autoComplete="given-name" />
              </Field>
              <Field label={t('learnUi.profile.lastName')}>
                <Input value={last} onChange={(e) => setLast(e.target.value)} maxLength={60} autoComplete="family-name" />
              </Field>
            </div>
            <p className="text-xs text-ink-500">{t('learnUi.profile.nameHint')}</p>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={busy === 'name' || !changed || !first.trim()}>
                {t('learnUi.profile.save')}
              </Button>
              <Status note={nameNote} />
            </div>
          </form>
        </Card>

        <div className="space-y-6">
          <Card data-reveal="soft">
            <CardHeader title={t('learnUi.profile.language')} subtitle={t('learnUi.profile.languageHint')} />
            <div role="radiogroup" aria-label={t('learnUi.profile.language')} className="flex flex-wrap gap-2">
              {SUPPORTED_LOCALES.map((lng) => {
                const active = i18n.language === lng
                return (
                  <button
                    key={lng}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => void setLocale(lng)}
                    className={cx(
                      'inline-flex h-10 items-center gap-2 rounded-full border px-5 text-sm font-semibold transition',
                      active ? 'border-brand-500 bg-brand-500 text-white' : 'border-ink-700 text-ink-300 hover:border-brand-300 hover:text-ink-100',
                    )}
                  >
                    {active && <Icon name="check" className="size-4" strokeWidth={3} />}
                    {t(`learnUi.profile.languages.${lng}`)}
                  </button>
                )
              })}
            </div>
          </Card>

          <Card data-reveal="soft">
            <CardHeader title={t('learnUi.profile.reminders')} subtitle={t('learnUi.profile.remindersHint', { bot: `@${SUPPORT_BOT}` })} />
            <div className="flex flex-wrap items-center gap-4">
              <Toggle checked={!profile.remindersOff} onChange={(v) => void setReminders(v)} label={t('learnUi.profile.remindersToggle')} />
              <ButtonAnchor href={SUPPORT_BOT_URL} target="_blank" rel="noopener" variant="ghost" size="sm">
                @{SUPPORT_BOT}
                <Icon name="external" className="size-3.5" />
              </ButtonAnchor>
            </div>
            <div className="mt-3">
              <Status note={remNote} />
            </div>
          </Card>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card data-reveal="soft">
          <CardHeader title={t('learnUi.profile.sessions')} subtitle={t('learnUi.profile.sessionsHint')} />
          <p className="text-sm text-ink-300">{t('learnUi.profile.sessionsCount', { count: profile.sessions })}</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="outline" disabled={busy === 'sess' || profile.sessions <= 1} onClick={() => void closeOthers()}>
              <Icon name="logout" className="size-4" />
              {t('learnUi.profile.sessionsClose')}
            </Button>
            <Status note={sessNote} />
          </div>
        </Card>

        <Card data-reveal="soft" className="border-red-500/20">
          <CardHeader title={t('learnUi.profile.delete')} subtitle={t('learnUi.profile.deleteHint')} />
          {!profile.canDelete ? (
            <p className="rounded-2xl bg-ink-800 px-4 py-3 text-sm text-ink-300">{t('learnUi.profile.deleteStaff')}</p>
          ) : !confirming ? (
            <Button variant="outline" onClick={() => setConfirming(true)} className="border-red-500/40 text-red-700 hover:bg-red-500/5">
              {t('learnUi.profile.deleteStart')}
            </Button>
          ) : (
            <div className="space-y-3">
              <ul className="list-disc space-y-1 pl-5 text-sm text-ink-300 marker:text-emerald-500">
                <li>{t('learnUi.profile.deleteLoss1')}</li>
                <li>{t('learnUi.profile.deleteLoss2')}</li>
                <li>{t('learnUi.profile.deleteLoss3')}</li>
              </ul>
              <Field label={t('learnUi.profile.deleteType', { word: confirmWord })}>
                <Input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" autoCapitalize="characters" />
              </Field>
              {delErr && <ErrorNote>{delErr}</ErrorNote>}
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={busy === 'del' || word.trim().toUpperCase() !== confirmWord.toUpperCase()}
                  onClick={() => void remove()}
                  className="bg-red-600 text-white hover:bg-red-700"
                >
                  {t('learnUi.profile.deleteConfirm')}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setConfirming(false)
                    setWord('')
                    setDelErr(null)
                  }}
                >
                  {t('learnUi.profile.cancel')}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
