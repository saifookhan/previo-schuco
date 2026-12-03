'use client'

import { useTranslations } from 'next-intl'

type Field = 'name' | 'priceValidFrom' | 'priceValidTo'

/**
 * A new family's name and price validity, as the copy and import dialogs both ask them. `children` are extra fields
 * shown before the dates on their row (the copy's technical name).
 */
export const V2FamilyFields = ({
  idPrefix,
  nameLabel,
  nameHint,
  values,
  dateError,
  onChange,
  children,
}: {
  idPrefix: string
  nameLabel: string
  nameHint?: string
  values: Record<Field, string>
  /** From `useProductFamilyDetailsError`; shown in place of the hint, and Save stays disabled while there is one. */
  dateError: string | null
  onChange: (field: Field, value: string) => void
  children?: React.ReactNode
}) => {
  const t = useTranslations('productFamilyUpload')
  return (
    <>
      <div className="fld">
        <label htmlFor={`${idPrefix}-name`}>{nameLabel}</label>
        <input id={`${idPrefix}-name`} className="inp" required maxLength={200} value={values.name} onChange={(event) => onChange('name', event.target.value)} />
        {nameHint ? <span className="xs m">{nameHint}</span> : null}
      </div>
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        {children}
        <div className="fld sp">
          <label htmlFor={`${idPrefix}-from`}>{t('validFrom')}</label>
          <input
            id={`${idPrefix}-from`}
            type="date"
            className="inp"
            required
            max={values.priceValidTo || undefined}
            value={values.priceValidFrom}
            onChange={(event) => onChange('priceValidFrom', event.target.value)}
          />
        </div>
        <div className="fld sp">
          <label htmlFor={`${idPrefix}-to`}>{t('validTo')}</label>
          <input
            id={`${idPrefix}-to`}
            type="date"
            className="inp"
            min={values.priceValidFrom || undefined}
            value={values.priceValidTo}
            onChange={(event) => onChange('priceValidTo', event.target.value)}
          />
        </div>
      </div>
      <span className="xs" style={{ color: dateError ? 'var(--er)' : 'var(--fg3)' }}>
        {dateError ?? t('validityHint')}
      </span>
    </>
  )
}
