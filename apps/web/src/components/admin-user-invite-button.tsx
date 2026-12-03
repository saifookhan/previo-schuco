'use client'

import { Loader2, Plus, RefreshCw, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { generateTemporaryPassword, useAdminUserInvite, type AdminInviteOption } from '@/hooks/use-admin-user-invite'

const SELECT_CLASS =
  'flex h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand disabled:cursor-not-allowed disabled:opacity-50'


interface AdminUserInviteButtonProps {
  companies: AdminInviteOption[]
  roles: AdminInviteOption[]
  /** Companies or roles failed to load, so the form cannot be submitted. */
  optionsFailed: boolean
}

/**
 * Super-admin "Add user" on Admin → Users. Picks the company and the role,
 * then invites immediately (POST /api/admin/invites) — no pending approval.
 */
export const AdminUserInviteButton = ({ companies, roles, optionsFailed }: AdminUserInviteButtonProps) => {
  const t = useTranslations('adminUsers')
  const { form, saving, error, open, close, update, create } = useAdminUserInvite()

  const canSubmit = !saving && !optionsFailed && companies.length > 0 && roles.length > 0

  return (
    <>
      <Button type="button" className="gap-2" onClick={open}>
        <Plus className="h-4 w-4" />
        {t('addUser')}
      </Button>

      {form ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-6"
          onClick={() => !saving && close()}
        >
          <div
            className="max-h-full w-full max-w-md overflow-auto rounded-xl bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">{t('addUserTitle')}</p>
                <p className="text-xs text-slate-500">{t('addUserHint')}</p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={close}
                className="rounded-md p-1 disabled:opacity-50 text-slate-500 hover:bg-slate-100"
                aria-label={t('close')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              {optionsFailed ? <p className="text-xs text-red-600">{t('optionsLoadFailed')}</p> : null}
              {!optionsFailed && companies.length === 0 ? <p className="text-xs text-slate-500">{t('noCompanies')}</p> : null}

              <div className="space-y-1">
                <Label htmlFor="admin-invite-company">
                  {t('companyLabel')}
                  <span className="text-red-500"> *</span>
                </Label>
                <select
                  id="admin-invite-company"
                  className={SELECT_CLASS}
                  value={form.companyId}
                  disabled={saving || companies.length === 0}
                  onChange={(e) => update({ companyId: e.target.value })}
                >
                  <option value="">{t('selectCompany')}</option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="admin-invite-role">
                  {t('roleLabel')}
                  <span className="text-red-500"> *</span>
                </Label>
                <select
                  id="admin-invite-role"
                  className={SELECT_CLASS}
                  value={form.roleId}
                  disabled={saving || roles.length === 0}
                  onChange={(e) => update({ roleId: e.target.value })}
                >
                  <option value="">{t('selectRole')}</option>
                  {roles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="admin-invite-email">
                  {t('email')}
                  <span className="text-red-500"> *</span>
                </Label>
                <Input
                  id="admin-invite-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => update({ email: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="admin-invite-name">{t('name')}</Label>
                <Input
                  id="admin-invite-name"
                  value={form.name}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="admin-invite-password">{t('password')}</Label>
                <div className="flex gap-2">
                  <Input
                    id="admin-invite-password"
                    type="text"
                    autoComplete="off"
                    value={form.password}
                    onChange={(e) => update({ password: e.target.value })}
                  />
                  <Button type="button" variant="outline" className="shrink-0 gap-1.5" onClick={() => update({ password: generateTemporaryPassword() })}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    {t('generatePassword')}
                  </Button>
                </div>
                <p className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-800">{t('passwordTemporaryNotice')}</p>
              </div>
            </div>

            {error ? <p className="mt-3 text-xs text-red-600">{error}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={close}>
                {t('cancel')}
              </Button>
              <Button type="button" disabled={!canSubmit} className="gap-2" onClick={() => void create()}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {saving ? t('adding') : t('addUser')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
