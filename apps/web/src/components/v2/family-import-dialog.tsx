'use client'

import { useFormatter, useTranslations } from 'next-intl'

import { useAuth } from '@/hooks/use-auth'
import { IMPORT_COUNT_KEYS, useFamilyImport, type FamilyImportVersion } from '@/hooks/use-family-import'

import { V2FamilyFields } from './family-fields'
import { Sheet, Upload, Warning } from './icons'
import { V2Dialog } from './quote-editor/v2-dialogs'
import { ToggleRow } from './toggle-row'

/**
 * The design's Excel import: a button that picks the file, then "Import product family" (or "New version of …")
 * showing what the file holds and asking for the name, price validity and the publish and invoicing choices.
 */
export const V2ImportButton = ({ version, label, className }: { version?: FamilyImportVersion; label: string; className: string }) => {
  const t = useTranslations('productFamilyUpload')
  const tv = useTranslations('v2.families')
  const format = useFormatter()
  const { user, can } = useAuth()
  const { inputRef, checking, file, preview, fields, set, saving, error, dateError, pick, close, onFileSelected, save } = useFamilyImport(
    version,
    (id) => `/v2/product-families/${id}`,
  )

  if (!user || !can('catalog.edit')) return null

  const size = file ? format.number(Math.max(1, Math.round(file.size / 1024)), { style: 'unit', unit: 'kilobyte' }) : null

  return (
    <>
      <input ref={inputRef} type="file" accept=".xlsx" hidden onChange={(event) => void onFileSelected(event)} />
      <button type="button" className={className} disabled={checking} onClick={pick}>
        <Upload size={16} />
        {checking && !preview ? t('checking') : label}
      </button>

      {preview ? (
        <V2Dialog
          title={version ? t('versionTitle', { name: version.familyName }) : t('importTitle')}
          width={600}
          onClose={close}
          footer={
            <>
              <button type="button" className="btn o" disabled={saving} onClick={close}>
                {t('cancel')}
              </button>
              <button type="submit" form="v2-import-form" className="btn p" disabled={saving || checking || dateError !== null || fields.name.trim() === ''}>
                {saving ? t('saving') : version ? t('saveVersion') : t('saveFamily')}
              </button>
            </>
          }
        >
          <form
            id="v2-import-form"
            className="col"
            style={{ gap: 16 }}
            onSubmit={(event) => {
              event.preventDefault()
              void save()
            }}
          >
            <p className="s m" style={{ margin: 0 }}>
              {t('dialogHint')}
            </p>
            <div className="row" style={{ gap: 12, padding: '12px 14px', borderRadius: 12, boxShadow: 'inset 0 0 0 1px var(--l2)' }}>
              <span style={{ color: 'var(--ok)', display: 'inline-flex' }}>
                <Sheet size={20} />
              </span>
              <span className="col sp" style={{ minWidth: 0 }}>
                <span className="ell">{preview.fileName}</span>
                <span className="xs m ell">
                  {[size, tv('fileFamily', { name: preview.family.name })].filter(Boolean).join(' · ')}
                </span>
                {/* What else the file says about the family, to spot a workbook for the wrong one. */}
                {[preview.family.technicalName, preview.family.category, preview.family.brand].some(Boolean) ? (
                  <span className="xs m ell">{[preview.family.technicalName, preview.family.category, preview.family.brand].filter(Boolean).join(' · ')}</span>
                ) : null}
              </span>
              <button type="button" className="btn g sm" disabled={saving || checking} onClick={pick}>
                {checking ? t('checking') : t('changeFile')}
              </button>
            </div>

            <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, margin: 0 }}>
              {IMPORT_COUNT_KEYS.map((key) => (
                <div key={key} className="col" style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--raise)', boxShadow: 'inset 0 0 0 1px var(--l1)', flexDirection: 'column-reverse' }}>
                  <dt className="xs m">{t(`counts.${key}`)}</dt>
                  <dd className="num" style={{ fontSize: 20, margin: 0 }}>
                    {preview.counts[key]}
                  </dd>
                </div>
              ))}
            </dl>

            {preview.warnings.length > 0 ? (
              <div className="al wa">
                <Warning size={18} />
                <div className="t">
                  <b>{t('warningsTitle', { count: preview.warnings.length })}</b>
                  {preview.warnings.map((warning, index) => (
                    <span key={index} style={{ display: 'block' }}>
                      {t(`warnings.${warning.code}`, {
                        line: 'productLine' in warning ? warning.productLine : '',
                        characteristic: 'characteristic' in warning ? warning.characteristic : '',
                      })}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <V2FamilyFields
              idPrefix="v2-import"
              nameLabel={t('nameLabel')}
              nameHint={t('nameHint')}
              values={fields}
              dateError={dateError}
              onChange={(key, value) => set(key, value)}
            />
            <ToggleRow on={fields.publish} label={t('publishLabel')} hint={t('publishHint')} onChange={(on) => set('publish', on)} />
            <ToggleRow
              on={fields.readyForInvoicing}
              label={t('readyForInvoicingLabel')}
              hint={t('readyForInvoicingHint')}
              onChange={(on) => set('readyForInvoicing', on)}
            />
            {error ? (
              <div className="al er">
                <div className="t">{error}</div>
              </div>
            ) : null}
          </form>
        </V2Dialog>
      ) : null}
    </>
  )
}
