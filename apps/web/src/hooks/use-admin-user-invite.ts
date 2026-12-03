'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { useLoadingTransition } from '@/components/ui/loading-region'
import { useRouter } from '@/i18n/navigation'
import { showToast } from '@/lib/toast'
import type { UserDto } from '@schuco/contracts'

const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'

/** A readable temporary password, always longer than the 10-character minimum. */
export const generateTemporaryPassword = (): string => {
  const bytes = new Uint8Array(14)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => PASSWORD_ALPHABET[byte % PASSWORD_ALPHABET.length]).join('')
}

/** A company or role offered in the Add user form. */
export interface AdminInviteOption {
  id: string
  name: string
}

const EMPTY = { email: '', name: '', companyId: '', roleId: '', password: '' }
export type AdminInviteForm = typeof EMPTY

/**
 * The super-admin's "Add user": company, role, email, name and an optional temporary password; invites at once
 * (POST /api/admin/invites), with no approval step. The dialog closes once the user exists.
 */
export const useAdminUserInvite = () => {
  const t = useTranslations('adminUsers')
  const router = useRouter()
  const { startTransition } = useLoadingTransition()
  const [form, setForm] = useState<AdminInviteForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const update = (patch: Partial<AdminInviteForm>) => {
    setForm((current) => (current ? { ...current, ...patch } : current))
    setError(null)
  }

  const open = () => {
    setForm(EMPTY)
    setError(null)
  }
  // Not while the request runs: its error would land on a closed dialog and never be seen.
  const close = () => {
    if (!saving) setForm(null)
  }

  const create = async () => {
    if (!form) return
    const invalid = !form.email.trim()
      ? t('emailRequired')
      : !form.companyId
        ? t('companyRequired')
        : !form.roleId
          ? t('roleRequired')
          : form.password && form.password.length < 10
            ? t('passwordTooShort')
            : null
    if (invalid) {
      setError(invalid)
      return
    }
    setSaving(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email.trim(),
          name: form.name.trim() || undefined,
          companyId: form.companyId,
          roleIds: [form.roleId],
          ...(form.password ? { password: form.password } : {}),
        }),
      })
      const data = (await response.json().catch(() => ({}))) as { user?: UserDto; error?: string }
      if (!response.ok || !data.user) {
        setError(data.error ? `${t('addUserFailed')}: ${data.error}` : t('addUserFailed'))
        return
      }
      startTransition(() => router.refresh())
      // The user exists either way; adding again would only fail as a duplicate, so the dialog closes.
      setForm(null)
      if (data.user.status === 'invite_failed') showToast(t('inviteEmailFailed'), 'error')
    } catch {
      setError(t('addUserFailedUnreachable'))
    } finally {
      setSaving(false)
    }
  }

  return { form, saving, error, open, close, update, create }
}
