import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { apiPost } from '../../lib/api'
import { errorMessage, inputCls } from '../../pages/admin/ui'
import { LuCircleCheck } from 'react-icons/lu'

/** Ariza formasi: courseId berilsa kursga ariza, aks holda aloqa xabari. */
export function LeadForm({ courseId, defaultName = '', onDone }: { courseId?: number; defaultName?: string; onDone?: () => void }) {
  const { t } = useTranslation()
  const [form, setForm] = useState({ name: defaultName, phone: '+998 ', message: '' })
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle')
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setState('sending')
    setErr(null)
    try {
      await apiPost('/site/leads', { ...form, courseId })
      setState('done')
      onDone?.()
    } catch (x) {
      setErr(errorMessage(x))
      setState('idle')
    }
  }

  if (state === 'done')
    return (
      <p role="status" className="flex items-center gap-2 rounded-2xl bg-emerald-500/10 p-5 text-sm font-semibold text-emerald-800">
        <LuCircleCheck className="size-5 shrink-0" aria-hidden="true" /> {t(courseId ? 'lead.success' : 'lead.contactSuccess')}
      </p>
    )

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block">
        <span className="text-xs font-semibold tracking-wide text-ink-300 uppercase">{t('lead.name')}</span>
        <input required minLength={2} maxLength={100} autoComplete="name" className={`${inputCls} mt-1.5`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      </label>
      <label className="block">
        <span className="text-xs font-semibold tracking-wide text-ink-300 uppercase">{t('lead.phone')}</span>
        <input required type="tel" autoComplete="tel" inputMode="tel" maxLength={20} className={`${inputCls} mt-1.5`} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      </label>
      <label className="block">
        <span className="text-xs font-semibold tracking-wide text-ink-300 uppercase">{t('lead.message')}</span>
        <textarea rows={3} maxLength={1000} className={`${inputCls} mt-1.5`} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
      </label>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button type="submit" disabled={state === 'sending'} className="w-full rounded-full bg-brand-500 py-3 text-sm font-bold text-white shadow-md shadow-brand-500/25 hover:bg-brand-600 disabled:opacity-60">
        {state === 'sending' ? t('lead.sending') : t('lead.send')}
      </button>
    </form>
  )
}
