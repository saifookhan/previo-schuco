'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import type { UserDto } from '@schuco/contracts'

import { showToast } from '@/lib/toast'

import { Key, Send } from './icons'

type UserStatus = UserDto['status']

/** Users who can be sent their way in again: the invite while it is unanswered, a password reset once active. */
export const canSendAccessEmail = (status: UserStatus) => status === 'active' || status === 'invited' || status === 'invite_failed'

/**
 * "Resend invite" / "Reset password" on a user's row: emails them a link to set their own password. The admin never
 * sees or chooses it. `endpoint` is the company-admin route (/api/users/:id/…) or the super-admin's (/api/admin/users/:id/…).
 */
export const AccessEmailButton = ({ endpoint, email, status }: { endpoint: string; email: string; status: UserStatus }) => {
  const t = useTranslations('v2.accessEmail')
  const [sending, setSending] = useState(false)
  const reset = status === 'active'
  const label = reset ? t('reset') : t('resend')

  const send = async () => {
    setSending(true)
    try {
      const response = await fetch(endpoint, { method: 'POST' })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) {
        showToast(data.error ? `${t('failed')}: ${data.error}` : t('failed'), 'error')
        return
      }
      showToast(t(reset ? 'resetSent' : 'resendSent', { email }))
    } catch {
      showToast(t('unreachable'), 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <button type="button" className="btn g xs i" disabled={sending} aria-label={`${label}: ${email}`} title={label} onClick={() => void send()}>
      {reset ? <Key size={14} /> : <Send size={14} />}
    </button>
  )
}
