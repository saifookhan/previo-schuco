'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { IMPLIED_PERMISSIONS, permissionLock, type Permission, type RolePermissionsResponse } from '@schuco/contracts'

type Matrix = Record<string, Permission[]>

/** next-intl keys can't contain dots, so `catalog.view` is stored as `catalog_view`. */
export const permissionKey = (permission: Permission) => permission.replace('.', '_')

const cloneMatrix = (matrix: Record<string, readonly Permission[]>): Matrix =>
  Object.fromEntries(Object.entries(matrix).map(([role, perms]) => [role, [...perms]]))

const sameMatrix = (a: Matrix, b: Matrix) => {
  const roles = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...roles].every((role) => [...(a[role] ?? [])].sort().join() === [...(b[role] ?? [])].sort().join())
}

/**
 * The global role × permission matrix being edited (super-admin): what is allowed, which cells the API would
 * reject (locked), and saving the whole matrix.
 */
export const useRolePermissions = (initial: RolePermissionsResponse) => {
  const t = useTranslations('settingsAccessRights')
  const [saved, setSaved] = useState<Matrix>(() => cloneMatrix(initial.matrix))
  const [draft, setDraft] = useState<Matrix>(() => cloneMatrix(initial.matrix))
  const [isDefault, setIsDefault] = useState(initial.isDefault)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const dirty = !sameMatrix(draft, saved)

  /** Built-in roles have translated descriptions; custom ones show what was typed, if anything. */
  const roleDescription = (role: { id: string; description: string }) =>
    t.has(`roleDescriptions.${role.id}`) ? t(`roleDescriptions.${role.id}`) : role.description || t('customRole')

  const lockReason = (roleId: string, permission: Permission): string | null => {
    const lock = permissionLock(roleId, permission)
    if (lock === 'super-admin') {
      return t('lockSuperAdmin')
    }
    if (lock === 'company-admin-users') {
      return t('lockCompanyAdminUsers')
    }
    return null
  }

  const isAllowed = (roleId: string, permission: Permission) =>
    roleId === 'super-admin' ? true : draft[roleId]?.includes(permission) ?? false

  const toggle = (roleId: string, permission: Permission) => {
    // The saved matrix replaces the draft when the request answers, so a change made meanwhile would be lost.
    if (saving) return
    setMessage(null)
    setDraft((prev) => {
      const current = prev[roleId] ?? []
      let next = current.includes(permission) ? current.filter((p) => p !== permission) : [...current, permission]
      // edit needs view: granting edit grants view too, revoking view revokes edit too
      for (const [edit, view] of IMPLIED_PERMISSIONS) {
        if (next.includes(edit) && !next.includes(view)) {
          next = permission === edit ? [...next, view] : next.filter((p) => p !== edit)
        }
      }
      return { ...prev, [roleId]: next }
    })
  }

  const discard = () => {
    setMessage(null)
    setDraft(cloneMatrix(saved))
  }

  const save = async () => {
    setSaving(true)
    setMessage(null)
    try {
      const response = await fetch('/api/admin/role-permissions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matrix: draft }),
      })
      const data = (await response.json().catch(() => ({}))) as Partial<RolePermissionsResponse> & { error?: string }
      if (!response.ok || !data.matrix) {
        setMessage({ kind: 'error', text: data.error ? `${t('saveFailed')}: ${data.error}` : t('saveFailed') })
        return
      }
      setSaved(cloneMatrix(data.matrix))
      setDraft(cloneMatrix(data.matrix))
      setIsDefault(data.isDefault ?? false)
      setMessage({ kind: 'ok', text: t('saved') })
    } catch {
      setMessage({ kind: 'error', text: t('saveFailedUnreachable') })
    } finally {
      setSaving(false)
    }
  }

  return { dirty, isDefault, saving, message, roleDescription, lockReason, isAllowed, toggle, discard, save }
}
