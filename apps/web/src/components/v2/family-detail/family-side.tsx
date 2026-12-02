'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { ProductFamilyDetailsEditor } from '@/components/product-family-details-editor'
import { useProductFamilyFlag, type ProductFamilyFlag } from '@/components/product-family-flag-select'
import { usePriceValidityForm } from '@/components/product-family-price-validity'
import { useAuth } from '@/hooks/use-auth'
import type { ProductFamilyDetail } from '@/types/product-family'
import { priceValidityStatus } from '@schuco/contracts'

import { V2Dialog } from '../quote-editor/v2-dialogs'
import { dayText, ValidityBadge } from '../validity-badge'

/** "01/01/2026 – 31/12/2026", "from 01/01/2026", or null when the family has no dates (the design's day format). */
export const useValidityRange = () => {
  const t = useTranslations('v2.family')
  return ({ priceValidFrom, priceValidTo }: { priceValidFrom: string | null; priceValidTo: string | null }): string | null => {
    if (priceValidFrom && priceValidTo) return `${dayText(priceValidFrom)} – ${dayText(priceValidTo)}`
    if (priceValidFrom) return t('validFromOnly', { date: dayText(priceValidFrom) })
    if (priceValidTo) return t('validToOnly', { date: dayText(priceValidTo) })
    return null
  }
}

/** The family's price validity, with an Edit dialog for whoever manages the family. Quotes keep their prices. */
const ValidityCard = ({ family, canEdit, today }: { family: ProductFamilyDetail['family']; canEdit: boolean; today: string }) => {
  const t = useTranslations('v2.family')
  const tv = useTranslations('priceValidity')
  const range = useValidityRange()
  const [open, setOpen] = useState(false)
  const { from, setFrom, to, setTo, saving, error, dateError, reset, save } = usePriceValidityForm(family.id, family)
  const status = priceValidityStatus(family, today)

  return (
    <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <span className="row">
        <span className="sp">{t('priceValidity')}</span>
        {canEdit ? (
          <button
            type="button"
            className="btn g xs"
            onClick={() => {
              reset()
              setOpen(true)
            }}
          >
            {t('edit')}
          </button>
        ) : null}
      </span>
      <span className="row s m" style={{ gap: 8, flexWrap: 'wrap' }}>
        {range(family) ?? tv('notSet')}
        {status !== 'current' ? <ValidityBadge status={status} priceValidTo={family.priceValidTo} today={today} /> : null}
      </span>
      <span className="xs m">{t('validityHint')}</span>

      {open ? (
        <V2Dialog
          title={tv('editTitle')}
          subtitle={tv('editHint')}
          width={460}
          onClose={() => !saving && setOpen(false)}
          footer={
            <>
              <button type="button" className="btn o" disabled={saving} onClick={() => setOpen(false)}>
                {tv('cancel')}
              </button>
              <button type="submit" form="v2-validity-form" className="btn p" disabled={saving || dateError !== null}>
                {saving ? tv('saving') : tv('save')}
              </button>
            </>
          }
        >
          <form
            id="v2-validity-form"
            onSubmit={(event) => {
              event.preventDefault()
              void save().then((saved) => saved && setOpen(false))
            }}
            className="col"
            style={{ gap: 12 }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="fld">
                <label className="lbl" htmlFor="v2-validity-from">
                  {tv('validFrom')}
                </label>
                <input id="v2-validity-from" type="date" className="inp" required max={to || undefined} value={from} onChange={(event) => setFrom(event.target.value)} />
              </div>
              <div className="fld">
                <label className="lbl" htmlFor="v2-validity-to">
                  {tv('validTo')}
                </label>
                <input id="v2-validity-to" type="date" className="inp" min={from || undefined} value={to} onChange={(event) => setTo(event.target.value)} />
              </div>
            </div>
            <span className="xs m">{tv('validToHint')}</span>
            {dateError ? <span className="xs" style={{ color: 'var(--er)' }}>{dateError}</span> : null}
            {error ? <span className="s" style={{ color: 'var(--er)' }}>{error}</span> : null}
          </form>
        </V2Dialog>
      ) : null}
    </div>
  )
}

/** One of the family's Yes/No settings as the design's select; plain text for whoever may not change it. */
const FlagField = ({ flag, familyId, familyName, value: saved, canEdit }: { flag: ProductFamilyFlag; familyId: string; familyName: string; value: boolean; canEdit: boolean }) => {
  const t = useTranslations('productFamilyFlags')
  const { value, saving, change, allowed } = useProductFamilyFlag(flag, familyId, familyName, saved)
  const id = `v2-flag-${flag}`
  return (
    <div className="fld">
      <label className="lbl" htmlFor={canEdit && allowed ? id : undefined}>
        {t(`${flag}.title`)}
      </label>
      {canEdit && allowed ? (
        <select id={id} className="inp" value={value ? 'yes' : 'no'} disabled={saving} onChange={(event) => void change(event.target.value === 'yes')}>
          <option value="yes">{t('yes')}</option>
          <option value="no">{t('no')}</option>
        </select>
      ) : (
        <span className="s">{saved ? t('yes') : t('no')}</span>
      )}
    </div>
  )
}

/** The right column of the family page: its details, price validity and Yes/No settings. */
export const FamilySide = ({ detail, today }: { detail: ProductFamilyDetail; today: string }) => {
  const t = useTranslations('v2.family')
  const { can } = useAuth()
  const { family, canManage, editable } = detail
  const rows = (
    [
      ['brand', family.brand],
      ['category', family.category],
      ['technical', family.technicalName],
      ['distributor', family.distributor],
      ['owner', detail.ownerCompanyName ?? null],
    ] as const
  ).filter(([, value]) => value)

  return (
    <div className="col" style={{ gap: 16 }}>
      <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span className="row">
          <span className="sp">{t('details')}</span>
          <ProductFamilyDetailsEditor
            familyId={family.id}
            family={family}
            canEdit={editable && canManage}
            trigger={(open) => (
              <button type="button" className="btn g xs" onClick={open}>
                {t('edit')}
              </button>
            )}
          />
        </span>
        {rows.length > 0 ? (
          <dl className="kv" style={{ gridTemplateColumns: '96px 1fr', margin: 0 }}>
            {rows.map(([key, value]) => (
              <div key={key} style={{ display: 'contents' }}>
                <dt>{t(`field.${key}`)}</dt>
                <dd style={{ overflowWrap: 'anywhere' }}>{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <span className="s m">{t('noDetails')}</span>
        )}
      </div>
      <ValidityCard family={family} canEdit={canManage && can('catalog.edit')} today={today} />
      {(
        [
          ['hasPriceList', family.hasPriceList, canManage],
          ['readyForInvoicing', family.readyForInvoicing, canManage],
          // The caller's own company library, also for a family shared with it.
          ['inLibrary', detail.inLibrary, true],
        ] as const
      ).map(([flag, value, canEdit]) => (
        <FlagField key={flag} flag={flag} familyId={family.id} familyName={family.name} value={value} canEdit={canEdit} />
      ))}
    </div>
  )
}
