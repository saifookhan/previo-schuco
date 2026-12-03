'use client'

import { Loader2, Plus, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CompanyCapabilitiesField } from '@/components/company-capabilities-field'
import { useCompanyForm } from '@/hooks/use-company-admin'

/** "New company" button + modal for the super-admin companies panel. */
export const CompanyCreateButton = () => {
  const t = useTranslations('adminCompanies')
  const { form, saving, error, open, close, update, save: create } = useCompanyForm(null)

  return (
    <>
      <Button type="button" className="gap-2" onClick={() => open()}>
        <Plus className="h-4 w-4" />
        {t('newCompany')}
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
              <p className="text-sm font-semibold text-slate-900">{t('newCompanyTitle')}</p>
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
                idPrefix="company-new-cap"
                value={form.capabilities}
                onChange={(capabilities) => update({ capabilities })}
              />
              <div className="space-y-1">
                <Label htmlFor="company-new-name">{t('fieldName')}</Label>
                <Input
                  id="company-new-name"
                  value={form.name}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="company-new-vat">{t('fieldVatNumber')}</Label>
                <Input
                  id="company-new-vat"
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
              <Button type="button" disabled={saving} className="gap-2" onClick={() => void create()}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {saving ? t('creating') : t('create')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
