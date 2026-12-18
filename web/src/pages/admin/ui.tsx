import type { ButtonHTMLAttributes } from 'react'
import { ApiError } from '../../lib/api'
import i18n from '../../i18n'
import { Button as UiButton, Badge } from '../../components/ui'

// Forma elementlari endi umumiy UI to'plamida; admin sahifalari uchun shu yerdan ham olinadi
export { Field, Input, Textarea, Select, Toggle, inputCls } from '../../components/ui'

/** Admin tugmasi: eski nomlar (primary / ghost / danger) umumiy tugma variantlariga moslanadi */
export function Button({ variant = 'primary', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const map = { primary: 'primary', ghost: 'outline', danger: 'danger' } as const
  return <UiButton variant={map[variant]} {...p} />
}

export function StatusPill({ on, onLabel, offLabel }: { on: boolean; onLabel: string; offLabel: string }) {
  return <Badge tone={on ? 'success' : 'neutral'}>{on ? onLabel : offLabel}</Badge>
}

export function errorMessage(e: unknown): string {
  const code = e instanceof ApiError ? e.code : 'unknown'
  const key = `errors.${code}`
  const msg = i18n.t(key)
  return msg === key ? i18n.t('errors.unknown') : msg
}
