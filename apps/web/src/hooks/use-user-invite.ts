'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { useLoadingTransition } from '@/components/ui/loading-region'
import { useGrantableRoles } from '@/hooks/use-grantable-roles'
import { useRouter } from '@/i18n/navigation'
import type { UserDto } from '@schuco/contracts'

export type InviteForm = { email: string; name: string; roleIds: string[]; businessUnitIds: string[] }

const EMPTY: InviteForm = { email: '', name: '', roleIds: ['user'], businessUnitIds: [] }

/**
 * "Invite user" for a company-admin's own company. The user lands as `pending_approval` — no invite email goes out
 * until a super-admin approves it from the platform admin panel. `open` resets the form and loads the roles.
 */
export const useUserInvite = () => {
  const t = useTranslations('settingsUsers')
  const router = useRouter()
  // Refreshes run in the list's loading region, so it shows it is reloading (ADR 0014).
  const { startTransition } = useLoadingTransition()
  const roles = useGrantableRoles()
  const [form, setForm] = useState<InviteForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const open = () => {
    setForm(EMPTY)
    setError(null)
    void roles.load().then((available) => {
      // Keep only default selections that exist for this caller.
      if (available) {
        const ids = new Set(available.map((role) => role.id))
        setForm((current) => (current ? { ...current, roleIds: current.roleIds.filter((id) => ids.has(id)) } : current))
      }
    })
  }

  const close = () => {
    if (!saving) setForm(null)
  }

  const update = (change: Partial<InviteForm>) => setForm((current) => (current ? { ...current, ...change } : current))

  const toggle = (key: 'roleIds' | 'businessUnitIds', id: string) =>
    setForm((current) =>
      current ? { ...current, [key]: current[key].includes(id) ? current[key].filter((value) => value !== id) : [...current[key], id] } : current,
    )

  const create = async () => {
    if (!form) return
    if (!form.email.trim()) {
      setError(t('emailRequired'))
      return
    }
    if (form.roleIds.length === 0) {
      setError(t('rolesRequired'))
      return
    }
    setSaving(true)
    setError(null)
    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email,
          name: form.name || undefined,
          roleIds: form.roleIds,
          ...(form.businessUnitIds.length ? { businessUnitIds: form.businessUnitIds } : {}),
        }),
      })
      const data = (await response.json().catch(() => ({}))) as { user?: UserDto; error?: string }
      if (!response.ok || !data.user) {
        setError(data.error ? `${t('addUserFailed')}: ${data.error}` : t('addUserFailed'))
        return
      }
      setForm(null)
      startTransition(() => router.refresh())
    } catch {
      setError(t('addUserFailedUnreachable'))
    } finally {
      setSaving(false)
    }
  }

  return { form, saving, error, roles: roles.roles, rolesState: roles.state, open, close, update, toggle, create }
}
