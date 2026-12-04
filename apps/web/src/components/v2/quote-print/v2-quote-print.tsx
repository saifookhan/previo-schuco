'use client'

import {
  familyTotal,
  hasVisibleText,
  isEditableQuoteStatus,
  lineTotal,
  quoteTotal,
  totalsByCategory,
  type BusinessUnit,
  type CompanyProfile,
  type QuoteDocument,
  type QuoteFamily,
  type QuotePrintData,
  type QuotePrintFamilyImage,
  type QuotePrintSettings,
  type SalesContact,
} from '@schuco/contracts'
import { useTranslations } from 'next-intl'
import { Fragment, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'

import { familySpecifications } from '@/components/quote-editor/catalog'
import { familyImageSrc, imagesFor, usePrintPages, useQuotePrintDocument, type ContentItem } from '@/components/quote-print/use-quote-print'

import { useEuro } from '../format'
import { Check, Printer, Sliders, X } from '../icons'
import { vatByRate } from '../quote-editor/v2-closing'
import { useDismiss } from '../use-dismiss'

/** The board draws the A4 sheet 620px wide; every size on it is scaled to the real sheet (210mm = 793.7px). */
const S = (210 * (96 / 25.4)) / 620
const px = (value: number) => `${(value * S).toFixed(2)}px`
const PAGE_H = 297 * (96 / 25.4)
const PAD_Y = 44 * S
const HEADER_H = 58 * S
const FOOTER_H = 17 * S
const GAP = 18 * S
const CONTENT_H = PAGE_H - 2 * PAD_Y - HEADER_H - FOOTER_H - 2 * GAP

const INK = '#111614'
const MUTED = '#6B6668'
const RULE = '#E6E7E5'

const FLAGS = [
  'showSalesContact',
  'showImages',
  'showFamilyDescription',
  'showLineCharacteristics',
  'showFamilySummary',
  'showCategorySummary',
  'showTotal',
  'showPayments',
  'showActivities',
  'showExtraMarkup',
  'showDiscount',
] as const satisfies readonly (keyof QuotePrintSettings)[]

type Euro = ReturnType<typeof useEuro>
type T = ReturnType<typeof useTranslations<'quotePrint'>>
type TV2 = ReturnType<typeof useTranslations<'v2.print'>>

const muted: CSSProperties = { color: MUTED }
const sectionLabel: CSSProperties = { color: MUTED, marginBottom: px(2) }

/** The family table's columns: description, size, quantity, [markup], [discount], unit price, total. */
const columns = (settings: QuotePrintSettings) =>
  ['1fr', px(78), px(34), settings.showExtraMarkup ? px(40) : null, settings.showDiscount ? px(40) : null, px(78), px(84)].filter(Boolean).join(' ')

const FamilyImages = ({ images, size }: { images: QuotePrintFamilyImage[]; size: number }) =>
  images.length === 0 ? null : (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: px(6), marginTop: px(6) }}>
      {images.map((image) => (
        <figure key={image.id} style={{ margin: 0, width: px(size) }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- same-origin authenticated image */}
          <img src={familyImageSrc(image)} alt={image.title ?? ''} style={{ width: '100%', height: px(size * 0.66), objectFit: 'contain', background: '#FAFAFA', borderRadius: 3 }} />
          {image.title ? <figcaption style={{ ...muted, fontSize: px(9), textAlign: 'center' }}>{image.title}</figcaption> : null}
        </figure>
      ))}
    </div>
  )

/** The family's options with the positions that have them ("Details & specifications"), as the editor shows them. */
const FamilySpecifications = ({ family, code, brand, labels }: { family: QuoteFamily; code: string | null; brand: string | null; labels: { code: string; brand: string } }) => {
  const rows = familySpecifications(family, { family: { technicalName: code, brand } }, labels)
  if (rows.length === 0) return null
  const cell: CSSProperties = { padding: `${px(5)} ${px(8)}`, borderLeft: `1px solid ${RULE}`, minWidth: 0, overflowWrap: 'anywhere' }
  return (
    <div style={{ marginTop: px(6), border: `1px solid ${RULE}`, borderRadius: px(4), overflow: 'hidden', fontSize: px(10) }}>
      {rows.map((row, index) => (
        <div key={`${row.kind}-${row.label}-${row.value}`} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', borderTop: index === 0 ? undefined : `1px solid ${RULE}` }}>
          <span style={{ ...cell, borderLeft: 0 }}>{row.label}</span>
          <span style={{ ...cell, color: MUTED }}>{row.positions}</span>
          <span style={cell}>{row.value}</span>
        </div>
      ))}
    </div>
  )
}

/** The printed quote as a flat list of blocks, laid out on the pages in order. */
const buildItems = ({
  document,
  familyImages,
  familyCodes,
  t,
  tv,
  euro,
}: {
  document: QuoteDocument
  familyImages: QuotePrintFamilyImage[]
  familyCodes: QuotePrintData['familyCodes']
  t: T
  tv: TV2
  euro: Euro
}): ContentItem[] => {
  const settings = document.printSettings
  const excluded = new Set(settings.excludedImageIds ?? [])
  const codes = new Map(familyCodes.map((entry) => [entry.productFamilyId, entry]))
  const header = document.header
  const items: ContentItem[] = []
  const block = (key: string, element: ReactNode) =>
    items.push({ key, element: <div style={{ paddingBottom: px(18) }}>{element}</div> })

  block(
    'meta',
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: px(16), padding: `${px(12)} 0`, borderTop: `1px solid ${RULE}`, borderBottom: `1px solid ${RULE}` }}>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={muted}>{t('customer')}</span>
        <span>{header.customerName}</span>
        {header.customerAddress || header.customerCity ? <span>{[header.customerAddress, header.customerCity].filter(Boolean).join(', ')}</span> : null}
        {header.customerFiscalCode ? <span style={muted}>{header.customerFiscalCode}</span> : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={muted}>{t('project')}</span>
        <span>{header.projectLocation || '—'}</span>
      </div>
    </div>,
  )

  document.intro
    .filter((module) => hasVisibleText(module.html))
    .forEach((module) =>
      // Sanitized by the API on save (and the unsaved preview comes from the user's own editor).
      block(`intro-${module.id}`, <div className="v2-print-rich" dangerouslySetInnerHTML={{ __html: module.html }} />),
    )

  const cols = columns(settings)
  const head: CSSProperties = { fontWeight: 300, color: MUTED, paddingBottom: px(6), borderBottom: `1px solid ${INK}` }
  for (const family of document.families) {
    items.push({
      key: `fam-${family.id}`,
      keepWithNext: family.lines.length > 0,
      element: (
        <div>
          <div style={{ fontSize: px(13), fontWeight: 500 }}>{[family.name, family.category].filter(Boolean).join(' — ')}</div>
          {family.isAlternative ? <div style={{ ...muted, fontStyle: 'italic' }}>{t('familyAlternative')}</div> : null}
          {settings.showFamilyDescription && family.description ? <div style={{ ...muted, whiteSpace: 'pre-line', marginTop: px(2) }}>{family.description}</div> : null}
          <FamilySpecifications family={family} code={codes.get(family.productFamilyId ?? '')?.technicalName ?? null} brand={codes.get(family.productFamilyId ?? '')?.brand ?? null} labels={{ code: tv('specProductCode'), brand: tv('specBrand') }} />
          {settings.showImages ? <FamilyImages images={imagesFor(familyImages, family.productFamilyId, true, excluded)} size={150} /> : null}
          <div style={{ display: 'grid', gridTemplateColumns: cols, marginTop: px(6) }}>
            <span style={head}>{t('colDescription')}</span>
            <span style={{ ...head, textAlign: 'center' }}>{t('colSize')}</span>
            <span style={{ ...head, textAlign: 'center' }}>{t('colQty')}</span>
            {settings.showExtraMarkup ? <span style={{ ...head, textAlign: 'right' }}>{tv('colMarkup')}</span> : null}
            {settings.showDiscount ? <span style={{ ...head, textAlign: 'right' }}>{tv('colDiscount')}</span> : null}
            <span style={{ ...head, textAlign: 'right' }}>{t('colUnit')}</span>
            <span style={{ ...head, textAlign: 'right' }}>{t('colTotal')}</span>
          </div>
        </div>
      ),
    })
    for (const line of family.lines) {
      const characteristics = settings.showLineCharacteristics ? line.options.map((option) => option.value).filter(Boolean).join(' · ') : ''
      // The unit price before whichever of markup and discount print in their own column.
      const unit = line.unitPrice * (settings.showExtraMarkup ? 1 : 1 + line.extraMarkupPct / 100) * (settings.showDiscount ? 1 : 1 - line.discountPct / 100)
      const cell: CSSProperties = { padding: `${px(8)} 0`, borderBottom: `1px solid ${RULE}`, color: line.isAlternative ? MUTED : undefined }
      items.push({
        key: `line-${line.id}`,
        element: (
          <div className="num" style={{ display: 'grid', gridTemplateColumns: cols }}>
            <div style={cell}>
              <div>{[line.code, line.name].filter(Boolean).join(' · ')}</div>
              {characteristics ? <div style={{ ...muted, fontSize: px(10) }}>{characteristics}</div> : null}
              {line.isAlternative ? <div style={{ ...muted, fontSize: px(10), fontStyle: 'italic' }}>{t('lineAlternative')}</div> : null}
            </div>
            <div style={{ ...cell, textAlign: 'center' }}>{line.widthMm && line.heightMm ? `${line.widthMm}×${line.heightMm}` : '—'}</div>
            <div style={{ ...cell, textAlign: 'center' }}>{line.quantity}</div>
            {settings.showExtraMarkup ? <div style={{ ...cell, textAlign: 'right' }}>{line.extraMarkupPct ? `${line.extraMarkupPct}%` : '—'}</div> : null}
            {settings.showDiscount ? <div style={{ ...cell, textAlign: 'right' }}>{line.discountPct ? `${line.discountPct}%` : '—'}</div> : null}
            <div style={{ ...cell, textAlign: 'right' }}>{euro(unit)}</div>
            <div style={{ ...cell, textAlign: 'right' }}>{euro(lineTotal(line))}</div>
          </div>
        ),
      })
    }
    if (document.families.length > 1) {
      block(
        `fam-${family.id}-subtotal`,
        <div className="num" style={{ display: 'flex', justifyContent: 'flex-end', gap: px(16), paddingTop: px(6) }}>
          <span style={muted}>{t('subtotal', { name: family.name })}</span>
          <span>{euro(familyTotal(family))}</span>
        </div>,
      )
    } else {
      items.push({ key: `fam-${family.id}-end`, element: <div style={{ height: px(18) }} /> })
    }
  }

  const net = quoteTotal(document)
  const vat = vatByRate(document)
  const row = (label: string, value: string, style?: CSSProperties) => (
    <div style={{ display: 'flex', gap: px(12), ...style }}>
      <span style={{ flex: 1, ...(style ? undefined : muted) }}>{label}</span>
      <span className="num">{value}</span>
    </div>
  )
  for (const closing of document.closing) {
    const key = `closing-${closing.id}`
    if (closing.type === 'text') {
      if (hasVisibleText(closing.html)) block(key, <div className="v2-print-rich" dangerouslySetInnerHTML={{ __html: closing.html }} />)
    } else if (closing.type === 'familySummary' && settings.showFamilySummary) {
      block(
        key,
        <div style={{ display: 'flex', flexDirection: 'column', gap: px(4) }}>
          <span style={sectionLabel}>{t('familySummary')}</span>
          {document.families.map((family) => (
            <Fragment key={family.id}>{row(family.isAlternative ? `${family.name} (${tv('alternative')})` : family.name, euro(familyTotal(family)))}</Fragment>
          ))}
        </div>,
      )
    } else if (closing.type === 'categorySummary' && settings.showCategorySummary) {
      block(
        key,
        <div style={{ display: 'flex', flexDirection: 'column', gap: px(4) }}>
          <span style={sectionLabel}>{t('categorySummary')}</span>
          {totalsByCategory(document.families, closing.categoryOrder).map((entry) => (
            <Fragment key={entry.category}>{row(entry.category, euro(entry.total))}</Fragment>
          ))}
        </div>,
      )
    } else if (closing.type === 'total' && settings.showTotal) {
      const vatTotal = vat.reduce((sum, [, amount]) => sum + amount, 0)
      block(
        key,
        <div style={{ marginLeft: 'auto', width: px(220), display: 'flex', flexDirection: 'column', gap: px(4) }}>
          {row(tv('netTotal'), euro(net))}
          {vat.map(([rate, amount]) => (
            <Fragment key={rate}>{row(tv('vat', { rate }), euro(amount))}</Fragment>
          ))}
          {row(tv('total'), euro(net + vatTotal), { borderTop: `1px solid ${INK}`, paddingTop: px(6), fontSize: px(13) })}
        </div>,
      )
    } else if (closing.type === 'payments' && settings.showPayments && closing.rows.length > 0) {
      block(
        key,
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={muted}>{tv('payments')}</span>
          <span>{closing.rows.map((entry) => `${entry.pct}% ${entry.description}`.trim()).join(' · ')}</span>
        </div>,
      )
    } else if (closing.type === 'activities' && settings.showActivities) {
      const shown = closing.rows.filter((entry) => entry.enabled)
      if (shown.length === 0) continue
      const list = (included: boolean) => {
        const rows = shown.filter((entry) => entry.included === included)
        return rows.length === 0 ? null : (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <span style={muted}>{included ? t('included') : t('notIncluded')}</span>
            {rows.map((entry) => (
              <span key={entry.id}>{entry.description}</span>
            ))}
          </div>
        )
      }
      block(
        key,
        <div style={{ display: 'flex', flexDirection: 'column', gap: px(4) }}>
          <span style={sectionLabel}>{t('activities')}</span>
          <div style={{ display: 'flex', gap: px(16) }}>
            {list(true)}
            {list(false)}
          </div>
        </div>,
      )
    }
  }

  if (settings.showImages) {
    const groups = document.families.flatMap((family) => {
      const images = imagesFor(familyImages, family.productFamilyId, false, excluded)
      return images.length > 0 ? [{ family, images }] : []
    })
    if (groups.length > 0) {
      block(
        'extra-images',
        <div style={{ display: 'flex', flexDirection: 'column', gap: px(8) }}>
          <span style={sectionLabel}>{t('images')}</span>
          {groups.map(({ family, images }) => (
            <div key={family.id}>
              <div style={{ fontWeight: 500 }}>{family.name}</div>
              <FamilyImages images={images} size={110} />
            </div>
          ))}
        </div>,
      )
    }
  }

  return items
}

const PageHeader = ({ company, unit, reference, code, date }: { company: CompanyProfile; unit: BusinessUnit | null; reference: string; code: string; date: string }) => {
  const t = useTranslations('quotePrint')
  const legal = [company.vatNumber ? `${t('vatNumber')} ${company.vatNumber}` : null, company.sdiCode ? `SDI ${company.sdiCode}` : null].filter(Boolean).join(' · ')
  return (
    <div style={{ height: HEADER_H, flex: 'none', display: 'flex', alignItems: 'flex-start', gap: px(12) }}>
      {unit?.logoDataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- a data URL from the company profile
        <img src={unit.logoDataUrl} alt={unit.name} style={{ height: px(34), maxWidth: px(120), objectFit: 'contain', flex: 'none' }} />
      ) : null}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: px(18), fontWeight: 500, lineHeight: 1.3 }}>{company.name}</span>
        <span style={muted}>
          {unit?.address ?? company.fiscalAddress}
          {legal ? (
            <>
              <br />
              {legal}
            </>
          ) : null}
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flex: 'none' }}>
        <span style={muted}>{t('reference')}</span>
        <span className="num" style={{ fontSize: px(14) }}>
          {reference} · {code}
        </span>
        <span className="num" style={muted}>
          {date}
        </span>
      </div>
    </div>
  )
}

const SettingsMenu = ({
  settings,
  discountRequired,
  locked,
  saving,
  businessUnits,
  contact,
  imageChoices,
  onChange,
  onToggleImage,
}: {
  /** As saved: the discount column is not forced on here, so a change never stores the forced value. */
  settings: QuotePrintSettings
  discountRequired: boolean
  locked: boolean
  saving: boolean
  businessUnits: BusinessUnit[]
  contact: SalesContact | null
  imageChoices: ReturnType<typeof useQuotePrintDocument>['imageChoices']
  onChange: (change: (settings: QuotePrintSettings) => QuotePrintSettings) => void
  onToggleImage: (imageId: string) => void
}) => {
  const t = useTranslations('v2.print')
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, () => setOpen(false))
  // As in the quote's header: the branches the sales contact works for, or all of them.
  const units = contact ? businessUnits.filter((unit) => contact.businessUnitIds.includes(unit.id)) : businessUnits
  const excluded = settings.excludedImageIds ?? []

  const checkItem = (key: string, label: string, checked: boolean, onToggle: () => void, disabledReason?: string) => (
    <button
      key={key}
      type="button"
      role="menuitemcheckbox"
      aria-checked={checked}
      className="mi"
      title={disabledReason}
      disabled={saving || Boolean(disabledReason)}
      style={{ width: '100%', border: 0, background: 'none', textAlign: 'left' }}
      onClick={onToggle}
    >
      <span className={`cb${checked ? ' on' : ''}`}>{/* .mi greys its icons; the tick stays white on the filled box. */}
        {checked ? <Check size={12} strokeWidth={2.4} style={{ color: 'var(--acfg)' }} /> : null}</span>
      <span className="ell">{label}</span>
    </button>
  )

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        className="btn o"
        aria-haspopup="menu"
        aria-expanded={open}
        style={open ? { boxShadow: '0 0 0 1.5px var(--ac)' } : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <Sliders size={16} />
        {t('printSettings')}
      </button>
      {open ? (
        <div className="menu" role="menu" style={{ position: 'absolute', top: 48, right: 0, width: 300, zIndex: 3, maxHeight: 'calc(100vh - 80px)', overflow: 'auto' }}>
          {locked ? <div className="xs m" style={{ padding: '8px 10px 4px' }}>{t('lockedHint')}</div> : null}
          <div className="mlab">{t('showOnPdf')}</div>
          {FLAGS.map((flag) => {
            const forced = flag === 'showDiscount' && discountRequired
            return checkItem(flag, t(`flags.${flag}`), forced || settings[flag], () => onChange((saved) => ({ ...saved, [flag]: !saved[flag] })), forced ? t('discountRequired') : undefined)
          })}
          {settings.showImages && imageChoices.length > 0 ? (
            <>
              <div className="msep" />
              <div className="mlab">{t('photos')}</div>
              {imageChoices.map((image) =>
                checkItem(image.id, [image.familyName, image.title].filter(Boolean).join(' · ') || t('untitledPhoto'), !excluded.includes(image.id), () => onToggleImage(image.id)),
              )}
            </>
          ) : null}
          {units.length > 0 ? (
            <>
              <div className="msep" />
              <div style={{ padding: '6px 10px 8px' }}>
                <div className="fld">
                  <label className="lbl" htmlFor="v2-print-unit">
                    {t('businessUnit')}
                  </label>
                  <select
                    id="v2-print-unit"
                    className="inp"
                    disabled={saving}
                    value={settings.businessUnitId ?? ''}
                    onChange={(event) => {
                      const businessUnitId = event.target.value || null
                      onChange((saved) => ({ ...saved, businessUnitId }))
                    }}
                  >
                    {settings.businessUnitId && units.some((unit) => unit.id === settings.businessUnitId) ? null : <option value="">—</option>}
                    {units.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** The design's "Quote preview": A4 sheets with the print settings and "Print / Save PDF" above them. */
export const V2QuotePrint = ({
  data,
  businessUnits,
  salesContacts,
  unsaved,
}: {
  data: QuotePrintData
  businessUnits: BusinessUnit[]
  salesContacts: SalesContact[]
  unsaved: boolean
}) => {
  const t = useTranslations('quotePrint')
  const tv = useTranslations('v2.print')
  const euro = useEuro()
  // Inside the editor's preview window, which has the close and print buttons.
  const [embedded, setEmbedded] = useState(false)
  useEffect(() => setEmbedded(window.self !== window.top), [])
  const { shown, savedSettings, failed, saving, familyImages, imageChoices, discountRequired, changeSettings, toggleImage } = useQuotePrintDocument(data, unsaved)
  const items = useMemo(() => (shown ? buildItems({ document: shown, familyImages, familyCodes: data.familyCodes, t, tv, euro }) : []), [shown, familyImages, data.familyCodes, t, tv, euro])
  const { pages, measureRef } = usePrintPages(items, CONTENT_H)

  if (failed || !shown) {
    return (
      <div className="page" style={{ alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div className="card" style={{ padding: 32, textAlign: 'center', maxWidth: 420 }}>
          <div>{failed ? t('nothingToShow') : t('preparing')}</div>
          {failed ? <div className="s m" style={{ marginTop: 6 }}>{t('nothingToShowHint')}</div> : null}
        </div>
      </div>
    )
  }

  const settings = shown.printSettings
  // The profile's lists follow a change made here; the saved payload's own picks are the fallback.
  const unit = businessUnits.find((entry) => entry.id === settings.businessUnitId) ?? (unsaved ? businessUnits[0] : data.businessUnit) ?? null
  const contact = salesContacts.find((entry) => entry.id === settings.salesContactUserId) ?? (unsaved ? null : data.salesContact)
  const code = `V${data.version.version}A${data.version.alternative}`
  // The ISO date as the design prints it (27/11/2026), with no time zone to shift it.
  const date = shown.header.quoteDate.split('-').reverse().join('/')
  const total = pages?.length ?? 1

  return (
    <>
      <div className="row v2-print-bar" style={{ height: embedded ? 52 : 64, padding: '0 20px', gap: 12, background: 'var(--bg)', boxShadow: '0 1px 0 var(--l1)', position: 'sticky', top: 0, zIndex: 4 }}>
        {embedded ? null : (
          <button type="button" className="btn g i" aria-label={t('close')} onClick={() => window.close()}>
            <X size={18} />
          </button>
        )}
        <span className="h3">{tv('title')}</span>
        {pages ? <span className="s m">{t('pages', { count: total })}</span> : null}
        <span className="sp" />
        <SettingsMenu
          settings={savedSettings ?? settings}
          discountRequired={discountRequired}
          locked={!unsaved && !isEditableQuoteStatus(data.version.status)}
          saving={saving}
          businessUnits={businessUnits}
          contact={contact}
          imageChoices={imageChoices}
          onChange={(change) => void changeSettings(change)}
          onToggleImage={toggleImage}
        />
        {embedded ? null : (
          <button type="button" className="btn p" onClick={() => window.print()}>
            <Printer size={16} />
            {t('print')}
          </button>
        )}
      </div>

      <div
        ref={measureRef}
        aria-hidden
        className="v2-sheet-text"
        style={{ position: 'fixed', left: -9999, top: 0, width: `calc(210mm - ${px(96)})`, visibility: 'hidden', pointerEvents: 'none' }}
      >
        {items.map((item) => (
          <div key={item.key} data-key={item.key}>
            {item.element}
          </div>
        ))}
      </div>

      <div className="v2-sheets">
        {(pages ?? []).map((group, index) => (
          <div key={index} className="v2-sheet v2-sheet-text" style={{ padding: `${px(44)} ${px(48)}`, gap: GAP }}>
            <PageHeader company={data.company} unit={unit} reference={data.quote.reference} code={code} date={date} />
            <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
              {group.map((item) => (
                <Fragment key={item.key}>{item.element}</Fragment>
              ))}
            </div>
            <div className="row" style={{ height: FOOTER_H, flex: 'none', ...muted }}>
              <span className="sp ell">
                {settings.showSalesContact && contact ? `${t('yourContact')}: ${[contact.name, contact.email, contact.phone].filter(Boolean).join(' · ')}` : null}
              </span>
              <span>{t('pageOf', { page: index + 1, pages: total })}</span>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
