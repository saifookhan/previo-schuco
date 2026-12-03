'use client'

import { useTranslations } from 'next-intl'

import type { useFamilyCopy } from '@/hooks/use-family-copy'
import type { ProductFamilyDetail } from '@/types/product-family'

import { Copy, Info } from '../icons'
import { V2Dialog } from '../quote-editor/v2-dialogs'
import { useValidityRange } from './family-side'

/** The design's "Copy as a new family": what is copied, the copy's name, technical name and price validity. */
export const CopyDialog = ({ detail, copy }: { detail: ProductFamilyDetail; copy: ReturnType<typeof useFamilyCopy> }) => {
  const t = useTranslations('v2.family.copy')
  const tv = useTranslations('priceValidity')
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
        <div className="fld">
          <label htmlFor="v2-copy-name">{t('name')}</label>
          <input id="v2-copy-name" className="inp" required maxLength={200} value={details.name} onChange={(event) => set('name', event.target.value)} />
        </div>
        <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
          <div className="fld sp">
            <label htmlFor="v2-copy-technical">{t('technicalName')}</label>
            <input id="v2-copy-technical" className="inp" maxLength={200} value={details.technicalName ?? ''} onChange={(event) => set('technicalName', event.target.value)} />
          </div>
          <div className="fld sp">
            <label htmlFor="v2-copy-from">{tv('validFrom')}</label>
            <input
              id="v2-copy-from"
              type="date"
              className="inp"
              required
              max={details.priceValidTo || undefined}
              value={details.priceValidFrom}
              onChange={(event) => set('priceValidFrom', event.target.value)}
            />
          </div>
          <div className="fld sp">
            <label htmlFor="v2-copy-to">{tv('validTo')}</label>
            <input
              id="v2-copy-to"
              type="date"
              className="inp"
              min={details.priceValidFrom || undefined}
              value={details.priceValidTo}
              onChange={(event) => set('priceValidTo', event.target.value)}
            />
          </div>
        </div>
        {dateError ? <span className="xs" style={{ color: 'var(--er)' }}>{dateError}</span> : null}
        <div className="row" style={{ gap: 10 }}>
          <button
            type="button"
            className={`tg${details.readyForInvoicing ? ' on' : ''}`}
            role="switch"
            aria-checked={details.readyForInvoicing}
            aria-labelledby="v2-copy-ready"
            onClick={() => copy.update((current) => ({ ...current, readyForInvoicing: !current.readyForInvoicing }))}
          />
          <span className="col">
            <span id="v2-copy-ready" className="s">
              {tf('readyForInvoicing.title')}
            </span>
            <span className="xs m">{t('readyHint')}</span>
          </span>
        </div>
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
