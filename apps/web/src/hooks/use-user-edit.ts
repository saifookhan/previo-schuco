'use client'

import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'

import { useLoadingTransition } from '@/components/ui/loading-region'
import { useAuth } from '@/hooks/use-auth'
import { useGrantableRoles } from '@/hooks/use-grantable-roles'
import { useRouter } from '@/i18n/navigation'
import { showToast } from '@/lib/toast'
import type { UserDto } from '@schuco/contracts'

export type UserEditForm = { name: string; phone: string; roleIds: string[]; active: boolean }

const ADMIN_ROLES = ['company-admin', 'super-admin']

/**
 * Editing a user (of the caller's company by default; the super-admin's list passes its own `endpoint`): name, roles, active/inactive. Email is the sign-in identity, so it isn't
 * editable. The API enforces the same rules (no self-deactivation, keep your own admin role); roles the caller can't
 * grant stay as they are and are shown locked. `canEdit` is false for a super-admin edited by anyone else.
 */
export const useUserEdit = (target: UserDto, endpoint = `/api/users/${target.id}`) => {
  const t = useTranslations('settingsUsers')
  const router = useRouter()
  // Refreshes run in the list's loading region, so it shows it is reloading (ADR 0014).
  const { startTransition } = useLoadingTransition()
  const { user, hasRole } = useAuth()
  const roles = useGrantableRoles()
  const [form, setForm] = useState<UserEditForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canEdit = Boolean(user) && !(target.roles.some((role) => role.id === 'super-admin') && !hasRole('super-admin'))
  const isSelf = target.id === user?.id
  const canToggleStatus = target.status === 'active' || target.status === 'inactive'
  /** Your own admin role stays, so you can't lock yourself out. */
  const holdsOwnAdminRole = isSelf && target.roles.some((role) => ADMIN_ROLES.includes(role.id))

  const start = () => {
    setForm({ name: target.name ?? '', phone: target.phone ?? '', roleIds: target.roles.map((role) => role.id), active: target.status !== 'inactive' })
    setError(null)
    void roles.load()
  }

  const close = () => {
    if (!saving) setForm(null)
  }

  const update = (change: Partial<UserEditForm>) => setForm((current) => (current ? { ...current, ...change } : current))

  const toggleRole = (id: string) =>
    setForm((current) =>
      current ? { ...current, roleIds: current.roleIds.includes(id) ? current.roleIds.filter((value) => value !== id) : [...current.roleIds, id] } : current,
    )

  const save = async () => {
    if (!form) return
    if (form.roleIds.length === 0) {
      setError(t('rolesRequired'))
      return
    }
    setSaving(true)
    setError(null)
    try {
      const response = await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          phone: form.phone,
          roleIds: form.roleIds,
          ...(canToggleStatus ? { status: form.active ? 'active' : 'inactive' } : {}),
        }),
      })
      const data = (await response.json().catch(() => ({}))) as { user?: UserDto; error?: string }
      if (!response.ok || !data.user) {
        setError(data.error ? `${t('editFailed')}: ${data.error}` : t('editFailed'))
        return
      }
      setForm(null)
      showToast(t('editSaved', { email: target.email }))
      startTransition(() => router.refresh())
    } catch {
      setError(t('editFailedUnreachable'))
    } finally {
      setSaving(false)
    }
  }

  /** Roles the caller can grant, plus any the user already holds (kept, shown read-only if not grantable). */
  const roleOptions = useMemo(
    () => [...roles.roles, ...target.roles.filter((role) => !roles.roles.some((r) => r.id === role.id)).map((role) => ({ ...role, description: '' }))],
    [roles.roles, target.roles],
  )
  const grantable = useMemo(() => new Set(roles.roles.map((role) => role.id)), [roles.roles])
  const isLocked = (roleId: string) => !grantable.has(roleId) || (holdsOwnAdminRole && ADMIN_ROLES.includes(roleId) && target.roles.some((r) => r.id === roleId))

  return {
    form,
    saving,
    error,
    rolesState: roles.state,
    roleOptions,
    isLocked,
    canEdit,
    isSelf,
    canToggleStatus,
    holdsOwnAdminRole,
    start,
    close,
    update,
    toggleRole,
    save,
  }
}
