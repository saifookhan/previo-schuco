'use client'

import { Loader2, Pencil, Power, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { CompanyDto } from '@schuco/contracts'
import { CompanyCapabilitiesField } from '@/components/company-capabilities-field'
import { useCompanyActive, useCompanyForm } from '@/hooks/use-company-admin'

interface CompanyRowActionsProps {
  company: CompanyDto
}

/** Edit + activate/deactivate for one row in the super-admin companies panel. */
export const CompanyRowActions = ({ company }: CompanyRowActionsProps) => {
  const t = useTranslations('adminCompanies')
  const { form, saving, error, open: openEdit, close, update, save } = useCompanyForm(company)
  const { toggling: togglingActive, toggle: toggleActive } = useCompanyActive(company)

  return (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={() => openEdit()}
        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        aria-label={t('edit')}
        title={t('edit')}
      >
        <Pencil className="h-4 w-4" />
      </button>
      <button
        type="button"
        disabled={togglingActive}
        onClick={() => void toggleActive()}
        className={
          company.isActive
            ? 'rounded-md p-1.5 text-slate-400 hover:bg-red-950/50 hover:text-red-400 disabled:opacity-50'
            : 'rounded-md p-1.5 text-slate-400 hover:bg-emerald-950/50 hover:text-emerald-400 disabled:opacity-50'
        }
        aria-label={company.isActive ? t('deactivate') : t('activate')}
        title={company.isActive ? t('deactivate') : t('activate')}
      >
        {togglingActive ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
      </button>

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
              <p className="text-sm font-semibold text-slate-900">{t('editCompanyTitle')}</p>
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
              <CompanyCapabilitiesField
                idPrefix={`company-edit-cap-${company.id}`}
                value={form.capabilities}
                onChange={(capabilities) => update({ capabilities })}
              />
              <div className="space-y-1">
                <Label htmlFor={`company-edit-name-${company.id}`}>{t('fieldName')}</Label>
                <Input
                  id={`company-edit-name-${company.id}`}
                  value={form.name}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`company-edit-vat-${company.id}`}>{t('fieldVatNumber')}</Label>
                <Input
                  id={`company-edit-vat-${company.id}`}
                  value={form.vatNumber}
                  onChange={(e) => update({ vatNumber: e.target.value })}
                />
              </div>
            </div>

            {error ? <p className="mt-3 text-xs text-red-600">{error}</p> : null}
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={close}>
                {t('cancel')}
              </Button>
              <Button type="button" disabled={saving} className="gap-2" onClick={() => void save()}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {saving ? t('saving') : t('save')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
