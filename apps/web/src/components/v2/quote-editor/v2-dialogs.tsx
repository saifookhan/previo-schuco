'use client'

import {
  priceValidityStatus,
  priceValidityToday,
  quoteStatusSchema,
  quoteVariantCode,
  preferredVariant,
  type BusinessUnit,
  type QuoteHeader,
  type QuotePrintSettings,
  type QuoteStatus,
  type QuoteVariantRef,
  type SalesContact,
} from '@schuco/contracts'
import { useTranslations } from 'next-intl'
import { Fragment, useEffect, useRef, useState } from 'react'

import { useAuth } from '@/hooks/use-auth'
import type { ProductFamilySummary } from '@/types/product-family'

import { useEuro } from '../format'
import { Check, Copy, Info, Plus, Search, Star, X } from '../icons'
import { StatusBadge } from '../status-badge'
import { ValidityBadge } from '../validity-badge'

const searchInputStyle = { flex: 1, border: 0, outline: 0, background: 'none', font: 'inherit', color: 'var(--fg)', minWidth: 0 } as const

const FOCUSABLE = 'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'

/**
 * The design's dialog frame: a scrim that closes on an outside click, a title row, body and footer. As a modal it
 * takes the focus (its first field, else its first control), keeps Tab inside, closes on Escape and gives the focus
 * back to what had it when it closes.
 */
export const V2Dialog = ({
  title,
  subtitle,
  width,
  onClose,
  footer,
  children,
}: {
  title: string
  subtitle?: string
  width: number
  onClose: () => void
  footer: React.ReactNode
  children: React.ReactNode
}) => {
  const t = useTranslations('v2.editor')
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    const dialog = ref.current
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const body = dialog?.querySelector<HTMLElement>('.db')
    const first = body?.querySelector<HTMLElement>('input:not([disabled]), select:not([disabled]), textarea:not([disabled])') ?? dialog?.querySelector<HTMLElement>(FOCUSABLE)
    ;(first ?? dialog)?.focus()
    const onKey = (event: KeyboardEvent) => {
      // Only the top dialog when one opens over another.
      const dialogs = document.querySelectorAll('.dlg')
      if (!dialog || dialogs[dialogs.length - 1] !== dialog) return
      if (event.key === 'Escape') {
        event.preventDefault()
        closeRef.current()
      } else if (event.key === 'Tab') {
        const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => item.offsetParent !== null)
        if (items.length === 0) return
        const [head, tail] = [items[0]!, items[items.length - 1]!]
        const outside = !dialog.contains(document.activeElement)
        if (event.shiftKey && (outside || document.activeElement === head)) {
          event.preventDefault()
          tail.focus()
        } else if (!event.shiftKey && (outside || document.activeElement === tail)) {
          event.preventDefault()
          head.focus()
        }
      }
    }
    // On the document, after React's handlers: a field that handles Escape itself (and stops it) keeps it.
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      before?.focus()
    }
  }, [])

  return (
    <div className="scrim" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={ref} className="dlg" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} style={{ width, maxHeight: '88vh', outline: 'none' }}>
        <div className="dh">
          <div className="col sp">
            <h2 className="h2">{title}</h2>
            {subtitle ? (
              <p className="sub" style={{ marginTop: 4 }}>
                {subtitle}
              </p>
            ) : null}
          </div>
          <button type="button" className="btn g sm i" aria-label={t('close')} onClick={onClose}>
            <X size={17} />
          </button>
        </div>
        <div className="db" style={{ overflow: 'auto', minHeight: 0 }}>
          {children}
        </div>
        <div className="df">{footer}</div>
      </div>
    </div>
  )
}

const STATUS_HINT_KEYS = quoteStatusSchema.options

/** The status chip next to the title, and its menu with what each status means. */
export const StatusMenu = ({
  code,
  status,
  disabledReason,
  onPick,
  onClose,
}: {
  code: string
  status: QuoteStatus
  disabledReason: string | null
  onPick: (status: QuoteStatus) => void
  onClose: () => void
}) => {
  const t = useTranslations('v2.editor')
  return (
    <div className="menu" role="menu" style={{ position: 'absolute', left: 0, top: 36, width: 480, zIndex: 30 }}>
      <div className="mlab">{t('statusOf', { code })}</div>
      {STATUS_HINT_KEYS.map((value) => (
        <button
          key={value}
          type="button"
          role="menuitemradio"
          aria-checked={value === status}
          disabled={disabledReason !== null && value !== status}
          className={`mi${value === status ? ' on' : ''}`}
          style={{ height: 'auto', padding: '8px 10px', alignItems: 'flex-start', width: '100%', border: 0, background: value === status ? undefined : 'none', textAlign: 'left' }}
          onClick={() => {
            onClose()
            if (value !== status) onPick(value)
          }}
        >
          <span style={{ marginTop: 1, width: 132, flex: 'none' }}>
            <StatusBadge status={value} />
          </span>
          <span className="xs m sp" style={{ paddingTop: 3 }}>
            {t(`statusHint.${value}`)}
          </span>
          <span style={{ width: 16, color: 'var(--ac)', paddingTop: 3 }}>{value === status ? <Check size={15} /> : null}</span>
        </button>
      ))}
      <div className="msep" />
      <div className="xs m" style={{ padding: '4px 10px 6px' }}>
        {disabledReason ?? t('statusListNote')}
      </div>
    </div>
  )
}

/** Fix this version in place (only while in progress) or save as the next version; then set its status. */
export const SaveDialog = ({
  variants,
  version,
  alternative,
  status,
  saving,
  error,
  onSave,
  onClose,
}: {
  variants: QuoteVariantRef[]
  version: number
  alternative: number
  status: QuoteStatus
  saving: boolean
  error: string | null
  onSave: (mode: 'update' | 'newVersion', status: QuoteStatus) => void
  onClose: () => void
}) => {
  const t = useTranslations('v2.editor')
  const canUpdate = status === 'draft'
  const [mode, setMode] = useState<'update' | 'newVersion'>(canUpdate ? 'update' : 'newVersion')
  const [nextStatus, setNextStatus] = useState<QuoteStatus>(canUpdate ? status : 'draft')
  const code = quoteVariantCode(version, alternative)
  const nextVersion = Math.max(...variants.filter((v) => v.alternative === alternative).map((v) => v.version), version) + 1
  const target = mode === 'update' ? code : quoteVariantCode(nextVersion, alternative)

  const choice = (value: 'update' | 'newVersion', title: string, hint: string, disabled: boolean) => (
    <button
      type="button"
      role="radio"
      aria-checked={mode === value}
      disabled={disabled}
      onClick={() => setMode(value)}
      style={{
        display: 'flex',
        gap: 12,
        padding: '14px 16px',
        borderRadius: 14,
        border: 0,
        textAlign: 'left',
        font: 'inherit',
        color: 'inherit',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        boxShadow: mode === value ? '0 0 0 1.5px var(--ac)' : 'inset 0 0 0 1px var(--l2)',
        background: mode === value ? 'var(--acs)' : 'var(--bg)',
      }}
    >
      <span className={`rd${mode === value ? ' on' : ''}`} style={{ marginTop: 2 }} />
      <span className="col" style={{ gap: 2 }}>
        <span>{title}</span>
        <span className="s m">{hint}</span>
      </span>
    </button>
  )

  return (
    <V2Dialog
      title={t('saveTitle')}
      width={520}
      onClose={() => !saving && onClose()}
      footer={
        <>
          <button type="button" className="btn o" onClick={onClose} disabled={saving}>
            {t('cancel')}
          </button>
          <button type="button" className="btn p" disabled={saving} onClick={() => onSave(mode, nextStatus)}>
            {saving ? t('saving') : t('saveCode', { code: target })}
          </button>
        </>
      }
    >
      <div role="radiogroup" className="col" style={{ gap: 10 }}>
        {choice('update', t('updateCode', { code }), canUpdate ? t('updateHint') : t('updateLockedHint'), !canUpdate)}
        {choice('newVersion', t('saveAsCode', { code: quoteVariantCode(nextVersion, alternative) }), t('saveAsHint', { code }), false)}
      </div>
      <div className="col" style={{ gap: 8 }}>
        <span className="lbl">{t('statusAfterSaving', { code: target })}</span>
        <div className="row" role="radiogroup" style={{ gap: 6, flexWrap: 'wrap' }}>
          {quoteStatusSchema.options
            .filter((value) => value !== 'archived')
            .map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={nextStatus === value}
                onClick={() => setNextStatus(value)}
                style={{ border: 0, padding: 0, background: 'none', cursor: 'pointer', borderRadius: 999, boxShadow: nextStatus === value ? '0 0 0 1.5px var(--ac)' : 'none' }}
              >
                <StatusBadge status={value} />
              </button>
            ))}
        </div>
      </div>
      {error ? (
        <div className="al er">
          <span className="t">{error}</span>
        </div>
      ) : null}
    </V2Dialog>
  )
}

/** Pick a catalog family usable today, own or shared, with a search; or start an empty one. */
export const AddFamilyDialog = ({
  families,
  loadingId,
  onPick,
  onPickEmpty,
  onClose,
}: {
  families: ProductFamilySummary[]
  loadingId: string | null
  onPick: (id: string) => void
  onPickEmpty: () => void
  onClose: () => void
}) => {
  const t = useTranslations('v2.editor')
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState<'own' | 'shared'>('own')
  const [chosen, setChosen] = useState<string | null>(null)
  const own = (family: ProductFamilySummary) => family.supplierCompanyId === user?.company.id
  const hasShared = families.some((family) => !own(family))
  const needle = query.trim().toLowerCase()
  const shown = families
    .filter((family) => !hasShared || (scope === 'own') === own(family))
    .filter((family) => !needle || [family.name, family.category ?? '', family.technicalName ?? ''].some((text) => text.toLowerCase().includes(needle)))
  const today = priceValidityToday()
  // Only families with an end date get a badge here; the picker lists quotable families only.
  const badge = (family: ProductFamilySummary) =>
    family.priceValidTo ? <ValidityBadge status={priceValidityStatus(family, today)} priceValidTo={family.priceValidTo} today={today} /> : null

  return (
    <V2Dialog
      title={t('addFamily')}
      width={620}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn g" onClick={onPickEmpty} style={{ marginRight: 'auto' }}>
            <Plus size={16} />
            {t('emptyFamily')}
          </button>
          <button type="button" className="btn o" onClick={onClose}>
            {t('cancel')}
          </button>
          <button type="button" className="btn p" disabled={!chosen || loadingId !== null} onClick={() => chosen && onPick(chosen)}>
            {loadingId ? t('adding') : t('addFamilyConfirm')}
          </button>
        </>
      }
    >
      <div className="row" style={{ gap: 8, flex: 'none' }}>
        <label className="search sm" style={{ flex: 1 }}>
          <Search size={17} />
          <input autoFocus value={query} placeholder={t('searchFamilies')} aria-label={t('searchFamilies')} onChange={(event) => setQuery(event.target.value)} style={searchInputStyle} />
        </label>
        {hasShared ? (
          <div className="seg sm" role="tablist">
            {(['own', 'shared'] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={scope === value}
                className={scope === value ? 'on' : undefined}
                style={{ border: 0, font: 'inherit', cursor: 'pointer' }}
                onClick={() => setScope(value)}
              >
                {t(`scope.${value}`)}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div className="lst" role="listbox" aria-label={t('addFamily')}>
        {shown.map((family) => (
          <button
            key={family.id}
            type="button"
            role="option"
            aria-selected={chosen === family.id}
            className="lr"
            onClick={() => setChosen(family.id)}
            onDoubleClick={() => onPick(family.id)}
            style={{
              minHeight: 60,
              width: '100%',
              textAlign: 'left',
              border: 0,
              borderBottom: '1px solid var(--l1)',
              cursor: 'pointer',
              background: chosen === family.id ? 'var(--acs)' : 'none',
              borderRadius: chosen === family.id ? 12 : 0,
            }}
          >
            <span className={`rd${chosen === family.id ? ' on' : ''}`} />
            <span className="col sp" style={{ minWidth: 0 }}>
              <span className="ell">{family.name}</span>
              <span className="xs m ell">{[family.category, `v${family.version}`, own(family) ? null : family.ownerCompanyName].filter(Boolean).join(' · ')}</span>
            </span>
            {badge(family)}
          </button>
        ))}
        {shown.length === 0 ? (
          <div className="s m" style={{ padding: '24px 0', textAlign: 'center' }}>
            {t('noFamilies')}
          </div>
        ) : null}
      </div>
    </V2Dialog>
  )
}

/** Versions down the side, alternatives across: open a variant, star it, or copy one into an empty cell. */
export const VariantsDialog = ({
  variants,
  version,
  alternative,
  busyId,
  canEdit,
  onOpen,
  onPromote,
  onBranch,
  onToggleFavorite,
  onNewAlternative,
  onClose,
}: {
  variants: QuoteVariantRef[]
  version: number
  alternative: number
  busyId: string | null
  canEdit: boolean
  onOpen: (variant: QuoteVariantRef) => void
  onPromote: (from: QuoteVariantRef) => void
  onBranch: (from: QuoteVariantRef) => void
  onToggleFavorite: (variant: QuoteVariantRef) => void
  onNewAlternative: () => void
  onClose: () => void
}) => {
  const t = useTranslations('v2.editor')
  const euro = useEuro()
  const [selected, setSelected] = useState({ version, alternative })
  const versions = [...new Set(variants.map((v) => v.version))].sort((a, b) => a - b)
  const alternatives = [...new Set(variants.map((v) => v.alternative))].sort((a, b) => a - b)
  const at = (v: number, a: number) => variants.find((x) => x.version === v && x.alternative === a)
  const preferredId = preferredVariant(variants)?.id
  const label = (a: number) => variants.find((x) => x.alternative === a && x.label)?.label
  const selectedVariant = at(selected.version, selected.alternative)
  const cellBox = { borderRadius: 14, height: 96 } as const

  return (
    <V2Dialog
      title={t('variantsTitle')}
      subtitle={t('variantsSubtitle')}
      width={Math.min(1100, 320 + alternatives.length * 220)}
      onClose={onClose}
      footer={
        <>
          {canEdit ? (
            <button type="button" className="btn g" disabled={busyId !== null} onClick={onNewAlternative} style={{ marginRight: 'auto' }}>
              <Plus size={16} />
              {t('newAlternative')}
            </button>
          ) : null}
          <button type="button" className="btn o" onClick={onClose}>
            {t('close')}
          </button>
          <button type="button" className="btn p" disabled={!selectedVariant} onClick={() => selectedVariant && onOpen(selectedVariant)}>
            {t('openCode', { code: quoteVariantCode(selected.version, selected.alternative) })}
          </button>
        </>
      }
    >
      <div style={{ display: 'grid', gridTemplateColumns: `44px repeat(${alternatives.length},minmax(180px,1fr))`, gap: 10, alignItems: 'center' }}>
        <span />
        {alternatives.map((a) => (
          <span key={a} className="s m ell">
            A{a}
            {label(a) ? ` · ${label(a)}` : ''}
          </span>
        ))}
        {versions.map((v) => (
          <Fragment key={v}>
            <span className="s m">V{v}</span>
            {alternatives.map((a) => {
              const variant = at(v, a)
              if (!variant) {
                // The server copies a variant only into the next version (same alternative) or the next alternative (same version).
                const above = at(v - 1, a)
                const from = above ?? at(v, a - 1)
                return from && canEdit ? (
                  <button
                    key={a}
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => (above ? onPromote(above) : onBranch(from))}
                    style={{ ...cellBox, border: 0, boxShadow: 'inset 0 0 0 1.5px var(--acm)', background: 'var(--acs)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'var(--ac)', fontSize: 13, cursor: 'pointer', font: 'inherit' }}
                  >
                    <Copy size={15} />
                    {t('copyHere', { code: quoteVariantCode(from.version, from.alternative) })}
                  </button>
                ) : (
                  <div key={a} style={{ ...cellBox, boxShadow: 'inset 0 0 0 1px var(--l1)', background: 'var(--raise)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg3)', fontSize: 13 }}>
                    {t('empty')}
                  </div>
                )
              }
              const isSelected = selected.version === v && selected.alternative === a
              return (
                <div
                  key={a}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  onClick={() => setSelected({ version: v, alternative: a })}
                  onDoubleClick={() => onOpen(variant)}
                  onKeyDown={(event) => event.key === 'Enter' && onOpen(variant)}
                  style={{ ...cellBox, boxShadow: isSelected ? '0 0 0 2px var(--ac)' : 'var(--sh1)', padding: '12px 14px', background: 'var(--bg)', display: 'flex', flexDirection: 'column', gap: 4, cursor: 'pointer' }}
                >
                  <div className="row" style={{ gap: 6 }}>
                    <b className="num" style={{ fontWeight: 500 }}>
                      {quoteVariantCode(v, a)}
                    </b>
                    {variant.label ? <span className="xs m ell">{variant.label}</span> : null}
                    <span className="sp" />
                    {variant.id === preferredId ? (
                      <span className="bd dk" style={{ height: 20, fontSize: 11 }}>
                        {t('final')}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      className="btn g xs i"
                      aria-label={variant.isFavorite ? t('unfavorite') : t('favorite')}
                      aria-pressed={variant.isFavorite}
                      disabled={busyId !== null}
                      style={{ width: 20, height: 20, color: variant.isFavorite ? 'var(--ac)' : 'var(--fg3)' }}
                      onClick={(event) => {
                        event.stopPropagation()
                        onToggleFavorite(variant)
                      }}
                    >
                      <Star size={14} />
                    </button>
                  </div>
                  <span className="num">{euro(variant.totalPrice)}</span>
                  <span>
                    <StatusBadge status={variant.status} />
                  </span>
                </div>
              )
            })}
          </Fragment>
        ))}
      </div>
      <div className="al inf">
        <Info size={17} />
        <div className="t">
          <span>{t('variantsNote')}</span>
        </div>
      </div>
    </V2Dialog>
  )
}

/** Customer, site, date, contact and branch of the quote (the meta line under the title opens it). */
export const HeaderDialog = ({
  reference,
  header,
  printSettings,
  salesContacts,
  businessUnits,
  readOnly,
  onSaveReference,
  onSave,
  onClose,
}: {
  /** The quote's own number, saved on its own (it belongs to the quote, not to a version). */
  reference: string
  header: QuoteHeader
  printSettings: QuotePrintSettings
  salesContacts: SalesContact[]
  businessUnits: BusinessUnit[]
  readOnly: boolean
  onSaveReference: (reference: string) => Promise<boolean>
  onSave: (header: QuoteHeader, printSettings: QuotePrintSettings) => void
  onClose: () => void
}) => {
  const t = useTranslations('v2.editor')
  const [draft, setDraft] = useState(header)
  const [number, setNumber] = useState(reference)
  const [saving, setSaving] = useState(false)
  const [print, setPrint] = useState(printSettings)
  const contact = salesContacts.find((c) => c.id === print.salesContactUserId)
  const units = contact ? businessUnits.filter((unit) => contact.businessUnitIds.includes(unit.id)) : businessUnits

  const text = (key: 'customerName' | 'customerFiscalCode' | 'customerAddress' | 'customerCity' | 'projectLocation', required = false) => (
    <div className="fld">
      <label htmlFor={`v2-header-${key}`}>
        {t(`header.${key}`)}
        {required ? ' *' : ''}
      </label>
      <input
        id={`v2-header-${key}`}
        className="inp"
        disabled={readOnly}
        value={draft[key] ?? ''}
        onChange={(event) => setDraft((d) => ({ ...d, [key]: required ? event.target.value : event.target.value || null }))}
      />
    </div>
  )

  const pickContact = (id: string) => {
    const next = salesContacts.find((c) => c.id === id)
    const nextUnits = next ? businessUnits.filter((unit) => next.businessUnitIds.includes(unit.id)) : businessUnits
    setPrint((p) => ({
      ...p,
      salesContactUserId: id || null,
      businessUnitId: nextUnits.some((unit) => unit.id === p.businessUnitId) ? p.businessUnitId : (nextUnits[0]?.id ?? p.businessUnitId),
    }))
  }

  return (
    <V2Dialog
      title={t('quoteDetails')}
      width={560}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn o" onClick={onClose}>
            {t('cancel')}
          </button>
          {readOnly ? null : (
            <button
              type="button"
              className="btn p"
              disabled={saving || !draft.customerName.trim() || !number.trim()}
              onClick={() => {
                const next = number.trim()
                const apply = () => onSave({ ...draft, customerName: draft.customerName.trim() }, print)
                if (next === reference) return apply()
                setSaving(true)
                void onSaveReference(next).then((saved) => {
                  setSaving(false)
                  if (saved) apply()
                })
              }}
            >
              {t('apply')}
            </button>
          )}
        </>
      }
    >
      <div className="fld">
        <label htmlFor="v2-header-reference">{t('header.reference')} *</label>
        <input id="v2-header-reference" className="inp" disabled={readOnly} maxLength={100} value={number} onChange={(event) => setNumber(event.target.value)} />
      </div>
      {text('customerName', true)}
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <div className="sp">{text('customerAddress')}</div>
        <div style={{ width: 170 }}>{text('customerCity')}</div>
      </div>
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <div className="sp">{text('projectLocation')}</div>
        <div className="fld" style={{ width: 170 }}>
          <label htmlFor="v2-header-date">{t('header.quoteDate')}</label>
          <input id="v2-header-date" type="date" className="inp" disabled={readOnly} value={draft.quoteDate} onChange={(event) => event.target.value && setDraft((d) => ({ ...d, quoteDate: event.target.value }))} />
        </div>
      </div>
      {text('customerFiscalCode')}
      <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
        <div className="fld sp">
          <label htmlFor="v2-header-contact">{t('header.salesContact')}</label>
          <select id="v2-header-contact" className="inp" disabled={readOnly} value={print.salesContactUserId ?? ''} onChange={(event) => pickContact(event.target.value)}>
            <option value="">{t('header.loggedInUser')}</option>
            {salesContacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name ?? c.email}
              </option>
            ))}
          </select>
        </div>
        {units.length > 1 ? (
          <div className="fld sp">
            <label htmlFor="v2-header-unit">{t('header.businessUnit')}</label>
            <select id="v2-header-unit" className="inp" disabled={readOnly} value={print.businessUnitId ?? ''} onChange={(event) => setPrint((p) => ({ ...p, businessUnitId: event.target.value || null }))}>
              {units.map((unit) => (
                <option key={unit.id} value={unit.id}>
                  {unit.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>
      <div className="fld">
        <label htmlFor="v2-header-notes">{t('header.notes')}</label>
        <textarea id="v2-header-notes" className="ta" rows={3} disabled={readOnly} value={draft.notes} onChange={(event) => setDraft((d) => ({ ...d, notes: event.target.value }))} />
      </div>
    </V2Dialog>
  )
}
