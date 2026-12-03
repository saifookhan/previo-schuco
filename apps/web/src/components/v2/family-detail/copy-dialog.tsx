'use client'

import { useTranslations } from 'next-intl'

import type { useFamilyCopy } from '@/hooks/use-family-copy'
import type { ProductFamilyDetail } from '@/types/product-family'

import { Copy, Info } from '../icons'
import { V2FamilyFields } from '../family-fields'
import { V2Dialog } from '../quote-editor/v2-dialogs'
import { ToggleRow } from '../toggle-row'
import { useValidityRange } from './family-side'

/** The design's "Copy as a new family": what is copied, the copy's name, technical name and price validity. */
export const CopyDialog = ({ detail, copy }: { detail: ProductFamilyDetail; copy: ReturnType<typeof useFamilyCopy> }) => {
  const t = useTranslations('v2.family.copy')
  const ta = useTranslations('productFamilyActions')
  const tf = useTranslations('productFamilyFlags')
  const range = useValidityRange()
  const { details, error, saving, dateError } = copy
  if (!details) return null

  const { family } = detail
  const options = detail.characteristics.filter((characteristic) => characteristic.parentId !== null).length
  const prices = range(family)
  const summary = [
    prices ? t('prices', { range: prices }) : null,
    t('lines', { count: detail.lines.length }),
    t('options', { count: options }),
    t('tables', { count: detail.matrices.length }),
  ].filter(Boolean)
  const set = (key: 'name' | 'technicalName' | 'priceValidFrom' | 'priceValidTo', value: string) => copy.update((current) => ({ ...current, [key]: value }))

  return (
    <V2Dialog
      title={t('title')}
      width={600}
      onClose={copy.close}
      footer={
        <>
          <button type="button" className="btn o" disabled={saving} onClick={copy.close}>
            {ta('cancel')}
          </button>
          <button type="submit" form="v2-copy-form" className="btn p" disabled={saving || dateError !== null || details.name.trim() === ''}>
            {saving ? ta('copySaving') : ta('copySave')}
          </button>
        </>
      }
    >
      <form
        id="v2-copy-form"
        className="col"
        style={{ gap: 16 }}
        onSubmit={(event) => {
          event.preventDefault()
          void copy.save()
        }}
      >
        <div className="row" style={{ gap: 12, padding: '12px 14px', borderRadius: 12, background: 'var(--raise)', boxShadow: 'inset 0 0 0 1px var(--l1)' }}>
          <span className="m">
            <Copy size={18} />
          </span>
          <span className="col sp" style={{ minWidth: 0 }}>
            <span className="ell">{t('from', { name: family.name, version: family.version })}</span>
            <span className="xs m">{summary.join(' · ')}</span>
          </span>
        </div>
        <V2FamilyFields idPrefix="v2-copy" nameLabel={t('name')} values={details} dateError={dateError} onChange={set}>
          <div className="fld sp">
            <label htmlFor="v2-copy-technical">{t('technicalName')}</label>
            <input id="v2-copy-technical" className="inp" maxLength={200} value={details.technicalName ?? ''} onChange={(event) => set('technicalName', event.target.value)} />
          </div>
        </V2FamilyFields>
        <ToggleRow
          on={details.readyForInvoicing}
          label={tf('readyForInvoicing.title')}
          hint={t('readyHint')}
          onChange={(on) => copy.update((current) => ({ ...current, readyForInvoicing: on }))}
        />
        <div className="al inf">
          <Info size={18} />
          <div className="t">
            <span>{t('info')}</span>
          </div>
        </div>
        {error ? (
          <div className="al er">
            <div className="t">{error}</div>
          </div>
        ) : null}
      </form>
    </V2Dialog>
  )
}
