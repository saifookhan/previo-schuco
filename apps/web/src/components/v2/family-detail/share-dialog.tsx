'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { useAuth } from '@/hooks/use-auth'
import { SHARE_FIELDS, SHARE_UNIT, shareItemGroups, useFamilyShares, type ShareField, type ShareRow } from '@/hooks/use-family-shares'
import { Link } from '@/i18n/navigation'
import type { FamilyShareableItem } from '@schuco/contracts'

import { initials } from '../format'
import { ChevronDown, Link as LinkIcon, X } from '../icons'
import { V2Dialog } from '../quote-editor/v2-dialogs'

/** A number field with its unit inside, as the design writes "5 %". */
const ValueInput = ({ value, unit, label, placeholder, title, width, compact, disabled, onChange, onBlur, onKeyDown }: {
  value: string
  unit: string
  label: string
  placeholder?: string
  title?: string
  width: number
  /** The 32px height of the per-line rows. */
  compact?: boolean
  disabled?: boolean
  onChange: (value: string) => void
  onBlur?: () => void
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void
}) => (
  <span style={{ position: 'relative', width, flex: 'none' }}>
    <input
      className="inp num"
      style={{ textAlign: 'right', paddingRight: 26, height: compact ? 32 : undefined }}
      inputMode="decimal"
      value={value}
      placeholder={placeholder}
      aria-label={label}
      title={title}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
    />
    <span className="xs m" style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}>
      {unit}
    </span>
  </span>
)

/** One company's discount, markup and installation hours for each line, then each option under its characteristic. */
const ItemValues = ({ row, items, onChange }: { row: ShareRow; items: FamilyShareableItem[]; onChange: (itemId: string, field: ShareField, value: string) => void }) => {
  const t = useTranslations('productFamilyShare')
  if (items.length === 0) return <span className="s m">{t('noItems')}</span>
  const { lines, options } = shareItemGroups(items)
  const sections = [
    ...(lines.length ? [{ title: t('lines'), items: lines }] : []),
    ...options.map(([name, group]) => ({ title: t('optionsOf', { name }), items: group })),
  ]
  return (
    <div className="col" style={{ gap: 4, padding: '4px 0 8px 44px' }}>
      <div className="row xs m" style={{ gap: 8 }}>
        <span className="sp" />
        {SHARE_FIELDS.map((field) => (
          <span key={field} style={{ width: 84, textAlign: 'right' }}>
            {t(field)}
          </span>
        ))}
      </div>
      {sections.map((section) => (
        <div key={section.title} className="col" style={{ gap: 6 }}>
          <span className="xs" style={{ fontWeight: 500, paddingTop: 6 }}>
            {section.title}
          </span>
          {section.items.map((item) => (
            <div key={item.id} className="row" style={{ gap: 8 }}>
              <span className="sp s ell" title={item.name}>
                {item.name}
              </span>
              {SHARE_FIELDS.map((field) => (
                <ValueInput
                  key={field}
                  width={84}
                  compact
                  unit={SHARE_UNIT[field]}
                  value={row.values[item.id]?.[field] ?? ''}
                  label={t(`${field}For`, { item: item.name, name: row.companyName })}
                  onChange={(value) => onChange(item.id, field, value)}
                />
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

/**
 * A company's one Discount or Markup for all its lines and options. Typing only drafts it: the value replaces every
 * line's and option's on Enter or leaving the field, and Escape drops the draft.
 */
const CompanyValue = ({ row, field, items, onCommit }: { row: ShareRow; field: 'discountPct' | 'markupPct'; items: FamilyShareableItem[]; onCommit: (value: string) => void }) => {
  const t = useTranslations('v2.family.share')
  const [draft, setDraft] = useState<string | null>(null)
  const values = new Set(items.map((item) => row.values[item.id]?.[field] ?? ''))
  // "Varies" only when the lines and options really differ.
  const varies = values.size > 1
  const commit = () => {
    if (draft !== null && draft.trim() !== '') onCommit(draft)
    setDraft(null)
  }
  return (
    <ValueInput
      width={84}
      unit={SHARE_UNIT[field]}
      value={draft ?? (values.size === 1 ? [...values][0]! : '')}
      placeholder={items.length === 0 ? '—' : varies ? t('varies') : undefined}
      title={t('setsAll')}
      disabled={items.length === 0}
      label={t(`${field}All`, { name: row.companyName })}
      onChange={setDraft}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit()
        if (event.key === 'Escape' && draft !== null) {
          // Drops the draft without closing the dialog.
          event.stopPropagation()
          setDraft(null)
        }
      }}
    />
  )
}

/**
 * The design's Share button and dialog: the companies the family is shared with, each with one discount and markup
 * for all its lines and options (or, opened, a value per line and option), and a picker to add a connected client.
 */
export const V2ShareButton = ({ familyId, familyName, isPublished }: { familyId: string; familyName: string; isPublished: boolean }) => {
  const t = useTranslations('v2.family.share')
  const ts = useTranslations('productFamilyShare')
  const { user, can } = useAuth()
  const [open, setOpen] = useState(false)
  const [picking, setPicking] = useState(false)
  const { loading, loaded, saving, error, rows, items, targets, available, load, add, remove, toggle, setValue, setAll, save } = useFamilyShares(familyId)

  if (!user || !can('catalog.share')) return null

  const close = () => !saving && setOpen(false)

  return (
    <>
      <button
        type="button"
        className="btn o"
        disabled={!isPublished}
        title={isPublished ? undefined : ts('publishFirst')}
        onClick={() => {
          setOpen(true)
          setPicking(false)
          void load()
        }}
      >
        <LinkIcon size={16} />
        {ts('share')}
      </button>

      {open ? (
        <V2Dialog
          title={ts('title', { name: familyName })}
          width={600}
          onClose={close}
          footer={
            <>
              <button type="button" className="btn o" disabled={saving} onClick={close}>
                {ts('cancel')}
              </button>
              <button type="button" className="btn p" disabled={saving || !loaded} onClick={() => void save().then((saved) => saved && setOpen(false))}>
                {saving ? ts('saving') : ts('save')}
              </button>
            </>
          }
        >
          <p className="s m" style={{ margin: 0 }}>
            {t('hint')}
          </p>
          {loading ? (
            <div className="col" aria-busy="true" style={{ gap: 12 }}>
              {[0, 1].map((row) => (
                <div key={row} className="row" style={{ gap: 12 }}>
                  <span className="sk" style={{ width: 32, height: 32, borderRadius: '50%' }} />
                  <span className="sk sp" />
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="col">
                <div className="row xs m" style={{ gap: 12, paddingBottom: 8 }}>
                  <span className="sp">{t('company')}</span>
                  <span style={{ width: 84, textAlign: 'right' }}>{ts('discountPct')}</span>
                  <span style={{ width: 84, textAlign: 'right' }}>{ts('markupPct')}</span>
                  <span style={{ width: 32 }} />
                </div>
                {rows.length === 0 ? (
                  <div className="s m" style={{ padding: '16px 0', borderTop: '1px solid var(--l1)' }}>
                    {ts('empty')}
                  </div>
                ) : null}
                {rows.map((row) => (
                  <div key={row.companyId} style={{ borderTop: '1px solid var(--l1)' }}>
                    <div className="row" style={{ gap: 12, padding: '12px 0' }}>
                      <span className="av g" aria-hidden>
                        {initials(row.companyName)}
                      </span>
                      <button
                        type="button"
                        className="col sp"
                        aria-expanded={row.open}
                        aria-controls={`v2-share-${row.companyId}`}
                        onClick={() => toggle(row.companyId)}
                        style={{ minWidth: 0, alignItems: 'flex-start', border: 0, background: 'none', padding: 0, font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer' }}
                      >
                        <span className="ell" style={{ maxWidth: '100%' }}>
                          {row.companyName}
                        </span>
                        <span className="row xs m" style={{ gap: 4 }}>
                          {row.fromPrevious ? `${ts('fromPrevious')} · ` : ''}
                          {t('perItem')}
                          <ChevronDown size={12} style={{ transform: row.open ? 'rotate(180deg)' : undefined }} />
                        </span>
                      </button>
                      {(['discountPct', 'markupPct'] as const).map((field) => (
                        <CompanyValue key={field} row={row} field={field} items={items} onCommit={(value) => setAll(row.companyId, field, value)} />
                      ))}
                      <button type="button" className="btn g sm i" aria-label={ts('remove', { name: row.companyName })} title={ts('remove', { name: row.companyName })} onClick={() => remove(row.companyId)}>
                        <X size={16} />
                      </button>
                    </div>
                    {row.open ? (
                      <div id={`v2-share-${row.companyId}`}>
                        <ItemValues row={row} items={items} onChange={(itemId, field, value) => setValue(row.companyId, itemId, field, value)} />
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
              {targets.length === 0 ? (
                <span className="s m">
                  {ts('noPartners')}{' '}
                  <Link href="/app/partners" style={{ color: 'var(--ac)' }}>
                    {ts('managePartners')}
                  </Link>
                </span>
              ) : (
                <div className="col" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="sel"
                    aria-expanded={picking}
                    aria-controls="v2-share-targets"
                    disabled={available.length === 0}
                    style={{ width: '100%', border: 0, color: 'var(--fg3)', fontWeight: 300, font: 'inherit', cursor: available.length ? 'pointer' : 'default' }}
                    onClick={() => setPicking((value) => !value)}
                  >
                    {available.length === 0 ? ts('allAdded') : t('addClient')}
                    <ChevronDown size={16} style={{ transform: picking ? 'rotate(180deg)' : undefined }} />
                  </button>
                  {/* In the flow rather than a floating menu, which the dialog's scrolling body would cut off. */}
                  {picking && available.length > 0 ? (
                    <div id="v2-share-targets" className="menu" style={{ position: 'static', width: '100%', maxHeight: 220, overflow: 'auto' }}>
                      {available.map((company) => (
                        <button
                          key={company.id}
                          type="button"
                          className="mi"
                          style={{ width: '100%', border: 0, background: 'none', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
                          onClick={() => {
                            add(company)
                            setPicking(false)
                          }}
                        >
                          {company.name}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              )}
              <span className="xs m">{ts('valuesHint')}</span>
            </>
          )}
          {error ? (
            <div className="al er">
              <div className="t">{error}</div>
            </div>
          ) : null}
        </V2Dialog>
      ) : null}
    </>
  )
}
