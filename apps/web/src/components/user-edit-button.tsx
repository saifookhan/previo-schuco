'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { Loader2, Pencil, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useUserEdit } from '@/hooks/use-user-edit'
import type { UserDto } from '@schuco/contracts'

/**
 * Pencil button + dialog to edit a user of the caller's company: name, roles, active/inactive.
 * Email is the sign-in identity, so it's shown but not editable. The API enforces the same
 * rules the dialog shows (no self-deactivation, keep your own admin role); roles the caller can't
 * grant stay as they are and are shown locked.
 */
export const UserEditButton = ({ user: target }: { user: UserDto }) => {
  const t = useTranslations('settingsUsers')
  const edit = useUserEdit(target)
  const { form, saving, error, rolesState, roleOptions, isLocked, isSelf, canToggleStatus, holdsOwnAdminRole } = edit

  if (!edit.canEdit) {
    return null
  }

  return (
    <>
      <Button
        type="button"
        variant="icon"
        size="icon"
        aria-label={t('editUser', { email: target.email })}
        title={t('edit')}
        onClick={edit.start}
      >
        <Pencil className="h-3.5 w-3.5" />
      </Button>

      <Dialog.Root open={form !== null} onOpenChange={(open) => (!open ? edit.close() : undefined)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/60" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] max-h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-xl bg-white p-5 shadow-xl focus:outline-none">
            {form ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void edit.save()
                }}
                className="space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Dialog.Title className="text-lg font-semibold text-slate-900">{t('editTitle')}</Dialog.Title>
                    <Dialog.Description className="mt-1 truncate text-sm text-slate-500">{target.email}</Dialog.Description>
                  </div>
                  <Dialog.Close asChild>
                    <button type="button" aria-label={t('close')} className="rounded p-1 text-slate-400 hover:text-slate-600" disabled={saving}>
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`edit-user-name-${target.id}`}>{t('name')}</Label>
                  <Input
                    id={`edit-user-name-${target.id}`}
                    value={form.name}
                    maxLength={200}
                    onChange={(e) => edit.update({ name: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`edit-user-phone-${target.id}`}>{t('phone')}</Label>
                  <Input
                    id={`edit-user-phone-${target.id}`}
                    type="tel"
                    value={form.phone}
                    maxLength={50}
                    onChange={(e) => edit.update({ phone: e.target.value })}
                  />
                  <p className="text-xs text-slate-500">{t('phoneHint')}</p>
                </div>

                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium text-slate-700">{t('role')}</legend>
                  {rolesState === 'loading' ? <p className="text-xs text-slate-400">{t('rolesLoading')}</p> : null}
                  {rolesState === 'failed' ? <p className="text-xs text-red-600">{t('rolesLoadFailed')}</p> : null}
                  {rolesState === 'ready'
                    ? roleOptions.map((role) => {
                        const locked = isLocked(role.id)
                        return (
                          <label
                            key={role.id}
                            htmlFor={`edit-user-${target.id}-role-${role.id}`}
                            className="flex cursor-pointer items-center gap-2.5"
                          >
                            <input
                              id={`edit-user-${target.id}-role-${role.id}`}
                              type="checkbox"
                              className="h-4 w-4 rounded border-slate-300 accent-brand"
                              disabled={locked}
                              checked={form.roleIds.includes(role.id)}
                              onChange={() => edit.toggleRole(role.id)}
                            />
                            <span className="text-sm text-slate-900">{role.name}</span>
                          </label>
                        )
                      })
                    : null}
                  {holdsOwnAdminRole ? (
                    <p className="text-xs text-slate-500">{t('ownAdminRoleHint')}</p>
                  ) : null}
                </fieldset>

                {canToggleStatus ? (
                  <label className="flex items-start gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-brand"
                      disabled={isSelf}
                      checked={form.active}
                      onChange={(e) => edit.update({ active: e.target.checked })}
                    />
                    <span>
                      {t('activeLabel')}
                      <span className="block text-xs text-slate-500">{isSelf ? t('activeSelfHint') : t('activeHint')}</span>
                    </span>
                  </label>
                ) : (
                  <p className="text-xs text-slate-500">{t('statusPendingHint')}</p>
                )}

                {error ? <p className="text-sm text-red-600">{error}</p> : null}

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <Dialog.Close asChild>
                    <Button type="button" variant="outline" disabled={saving}>
                      {t('cancel')}
                    </Button>
                  </Dialog.Close>
                  <Button type="submit" className="gap-2" disabled={saving || rolesState !== 'ready' || form.roleIds.length === 0}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {saving ? t('saving') : t('save')}
                  </Button>
                </div>
              </form>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
