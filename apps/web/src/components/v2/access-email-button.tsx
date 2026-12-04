'use client'

import { useTranslations } from 'next-intl'
import type { UserDto } from '@schuco/contracts'

import { showToast } from '@/lib/toast'

type UserStatus = UserDto['status']

/** Users who can be sent their way in again: the invite while it is unanswered, a password reset once active. */
export const canSendAccessEmail = (status: UserStatus) => status === 'active' || status === 'invited' || status === 'invite_failed'

/**
 * "Resend invite" / "Send password reset email" as a row-menu item: emails the user a link to set their own password.
 * The admin never sees or chooses it. `endpoint` is the company-admin route (/api/users/:id/…) or the super-admin's
 * (/api/admin/users/:id/…).
 */
export const AccessEmailItem = ({ endpoint, email, status, close }: { endpoint: string; email: string; status: UserStatus; close: () => void }) => {
  const t = useTranslations('v2.accessEmail')
  const reset = status === 'active'

  const send = async () => {
    close()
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
    }
  }

  return (
    <button type="button" role="menuitem" className="mi" style={ITEM_STYLE} onClick={() => void send()}>
      {reset ? t('reset') : t('resend')}
    </button>
  )
}

/** The look of a button used as a menu item. */
export const ITEM_STYLE: React.CSSProperties = { width: 240, border: 0, background: 'none', font: 'inherit', textAlign: 'left', cursor: 'pointer' }
