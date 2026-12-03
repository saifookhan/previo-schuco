'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { AlertTriangle, FileSpreadsheet, Loader2, Upload, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { ProductFamilyDetailsFields } from '@/components/product-family-details-fields'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/use-auth'
import { IMPORT_COUNT_KEYS, useFamilyImport, type FamilyImportVersion } from '@/hooks/use-family-import'

/**
 * Excel upload button and its dialog: the picked file is checked first (nothing saved), then the dialog shows what it
 * holds and asks for the details; only "Save" stores anything (`useFamilyImport`).
 */
export const ProductFamilyUploadButton = ({ version }: { version?: FamilyImportVersion }) => {
  const t = useTranslations('productFamilyUpload')
  const { user, can } = useAuth()
  const { inputRef, checking, preview, fields, setFields, saving, error, dateError, pick, close, onFileSelected, save } = useFamilyImport(
    version,
    (id) => `/app/product-families/${id}`,
  )

  if (!user || !can('catalog.edit')) {
    return null
  }

  return (
    <>
      <input ref={inputRef} type="file" accept=".xlsx" className="hidden" onChange={(e) => void onFileSelected(e)} />
      <Button
        type="button"
        variant={version ? 'outline' : 'default'}
        size={version ? 'sm' : 'default'}
        className="gap-2"
        disabled={checking}
        onClick={pick}
      >
        {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
        {checking ? t('checking') : version ? t('newVersionButton') : t('importButton')}
      </Button>

      <Dialog.Root open={preview !== null} onOpenChange={(open) => (!open ? close() : undefined)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/60" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] max-h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-xl bg-white p-5 shadow-xl focus:outline-none">
            {preview ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void save()
                }}
                className="space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <Dialog.Title className="text-lg font-semibold text-slate-900">
                      {version ? t('versionTitle', { name: version.familyName }) : t('importTitle')}
                    </Dialog.Title>
                    <Dialog.Description className="mt-1 text-sm text-slate-500">{t('dialogHint')}</Dialog.Description>
                  </div>
                  <Dialog.Close asChild>
                    <button type="button" aria-label={t('cancel')} className="rounded p-1 text-slate-400 hover:text-slate-600" disabled={saving}>
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                <section className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-900">
                      <FileSpreadsheet className="h-4 w-4 flex-shrink-0 text-green-700" />
                      <span className="truncate">{preview.fileName}</span>
                    </p>
                    <Button type="button" variant="ghost" size="sm" disabled={saving || checking} onClick={pick}>
                      {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : t('changeFile')}
                    </Button>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">
                    {t('workbookFamily')}: <span className="font-medium">{preview.family.name}</span>
                    {[preview.family.technicalName, preview.family.category, preview.family.brand].some(Boolean) ? (
                      <span className="text-slate-500">
                        {' '}
                        · {[preview.family.technicalName, preview.family.category, preview.family.brand].filter(Boolean).join(' · ')}
                      </span>
                    ) : null}
                  </p>
                  <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {IMPORT_COUNT_KEYS.map((key) => (
                      <div key={key} className="rounded-md bg-white px-3 py-2">
                        <dt className="text-xs text-slate-500">{t(`counts.${key}`)}</dt>
                        <dd className="text-base font-semibold text-slate-900">{preview.counts[key]}</dd>
                      </div>
                    ))}
                  </dl>
                  {preview.warnings.length > 0 ? (
                    <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                      <p className="flex items-center gap-2 font-medium">
                        <AlertTriangle className="h-4 w-4" />
                        {t('warningsTitle', { count: preview.warnings.length })}
                      </p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-6">
                        {preview.warnings.map((warning, index) => (
                          <li key={index}>
                            {t(`warnings.${warning.code}`, {
                              line: 'productLine' in warning ? warning.productLine : '',
                              characteristic: 'characteristic' in warning ? warning.characteristic : '',
                            })}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </section>

                <ProductFamilyDetailsFields
                  idPrefix="upload"
                  details={fields}
                  dateError={dateError}
                  onChange={setFields}
                  nameHint={t('nameHint')}
                />

                {error ? <p className="text-sm text-red-600">{error}</p> : null}

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <Dialog.Close asChild>
                    <Button type="button" variant="outline" disabled={saving}>
                      {t('cancel')}
                    </Button>
                  </Dialog.Close>
                  <Button type="submit" className="gap-2" disabled={saving || checking || dateError !== null}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {saving ? t('saving') : version ? t('saveVersion') : t('saveFamily')}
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
