'use client'

import { lineMarkedUpUnitPrice, lineTotal, lineTotalM2, vatRateSchema, type QuoteLine, type VatRate } from '@schuco/contracts'
import { useFormatter, useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState, type HTMLAttributes } from 'react'

import { catalogPricingKey, lineCharacteristics } from '@/components/quote-editor/catalog'
import { useQuoteEditor } from '@/components/quote-editor/context'
import type { Characteristic, ProductFamilyDetail, ProductLine } from '@/types/product-family'

import { useEuro } from '../format'
import { Check, ChevronDown, ChevronUp, Copy, Grip, Info, Layers, Lock, More, Pencil, Restore, Search, Trash, Warning, X } from '../icons'
import { V2Portal } from '../portal'
import { useDismiss } from '../use-dismiss'

const parseDecimal = (text: string): number => Number.parseFloat(text.replace('%', '').replace(',', '.'))

/** A number cell edited as text and applied on blur or Enter, so "1," can be typed. `format` must be stable (module-level). */
const NumberCell = ({
  value,
  format,
  parse,
  label,
  disabled,
  width = 58,
  onCommit,
  className = '',
}: {
  value: number | null
  format: (value: number | null) => string
  parse: (text: string) => number | null
  label: string
  disabled: boolean
  width?: number
  onCommit: (value: number | null) => void
  className?: string
}) => {
  const [text, setText] = useState(() => format(value))
  useEffect(() => setText(format(value)), [value, format])
  const commit = () => {
    if (text === format(value)) return
    const next = parse(text)
    // An emptied field that leaves the value as it was shows that value again, not "0.00".
    setText(format(next === null ? value : next))
    if (next !== value) onCommit(next)
  }
  return (
    <input
      className={`cell num ${className}`}
      style={{ width, minWidth: 0 }}
      inputMode="decimal"
      aria-label={label}
      value={text}
      disabled={disabled}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === 'Enter' && (event.target as HTMLInputElement).blur()}
    />
  )
}

const formatPlain = (value: number | null) => (value === null ? '' : String(value))
const formatPrice = (value: number | null) => (value ?? 0).toFixed(2)
const formatMarkup = (value: number | null) => String(100 + (value ?? 0))
const formatPercent = (value: number | null) => `${value ?? 0}%`
const parseSize = (text: string) => {
  const value = Number.parseFloat(text)
  return Number.isNaN(value) || value <= 0 ? null : value
}

/** What picking an option adds, as the catalog states it: free, from a price table, or its value. */
const useOptionHint = () => {
  const t = useTranslations('v2.editor')
  const euro = useEuro()
  return (value: Characteristic) =>
    value.pricingMatrixId ? t('priceTable') : !Number(value.value ?? 0) ? t('included') : `+ ${euro(value.value ?? 0)}`
}

type LineOption = QuoteLine['options'][number]

/** The columns of a characteristic row: its name, ... */
const NAME_WIDTH = 200
/** ... its value (a picker) ... */
const VALUE_WIDTH = 230
/** ... and what it adds per piece. The base row lines its amount up with these. */
const PRICE_WIDTH = 130

/** What a picked option adds per piece, typed over here: a typed one gets a pencil and a way back to the price list's. */
const OptionPriceCell = ({ option, price, disabled, onPrice }: { option: LineOption; price: number; disabled: boolean; onPrice: (price: number | null) => void }) => {
  const t = useTranslations('v2.editor')
  const manual = option.manualPrice != null
  return (
    <span className="row" style={{ gap: 2, width: PRICE_WIDTH, justifyContent: 'flex-end', color: manual ? 'var(--ac)' : undefined }}>
      {manual ? <Pencil size={11} /> : null}
      <NumberCell
        value={price}
        format={formatPrice}
        parse={(text) => (text.trim() === '' ? null : Math.max(0, parseDecimal(text) || 0))}
        label={t('optionPrice', { name: option.name })}
        disabled={disabled}
        width={84}
        className={manual ? 'v2-manual' : ''}
        onCommit={onPrice}
      />
      {manual && !disabled ? (
        <button type="button" className="btn g xs i" aria-label={t('backToListPrice')} title={t('backToListPrice')} onClick={() => onPrice(null)}>
          <Restore size={13} />
        </button>
      ) : null}
    </span>
  )
}

/** The text of a characteristic or its value, typed over for this quote only. */
const RenameInput = ({ text, label, onDone }: { text: string; label: string; onDone: (text: string | null) => void }) => {
  // Escape closes the input, and the blur that follows must not save what was typed.
  const cancelled = useRef(false)
  return (
    <input
      className="inp f"
      autoFocus
      maxLength={300}
      defaultValue={text}
      aria-label={label}
      style={{ height: 30, fontSize: 13, minWidth: 0, width: 190 }}
      onBlur={(event) => onDone(cancelled.current ? null : event.target.value.trim() || null)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') (event.target as HTMLInputElement).blur()
        if (event.key === 'Escape') {
          cancelled.current = true
          ;(event.target as HTMLInputElement).blur()
        }
      }}
    />
  )
}

/**
 * One characteristic of a line on its own row: its name, then its value with a searchable list of the
 * others (client point 2c). The name and the value can each be renamed for this quote, and set back.
 */
const OptionPicker = ({
  main,
  values,
  option,
  price,
  priced,
  disabled,
  onPick,
  onRename,
  onPrice,
}: {
  main: Characteristic
  values: Characteristic[]
  option: LineOption | undefined
  /** What the picked value adds per piece; null while the line's prices are not worked out. */
  price: number | null
  /** The line has its prices worked out (or on the way), so a picked value keeps a place for its price. */
  priced: boolean
  disabled: boolean
  onPick: (subId: string | null) => void
  onRename: (patch: Partial<Pick<LineOption, 'name' | 'value'>>) => void
  onPrice: (price: number | null) => void
}) => {
  const t = useTranslations('v2.editor')
  const hint = useOptionHint()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<'name' | 'value' | null>(null)
  const ref = useDismiss<HTMLSpanElement>(open, () => setOpen(false))
  const selectedId = option?.subCharacteristicId
  const selected = values.find((value) => value.id === selectedId)
  const needle = query.trim().toLowerCase()
  const shown = values.filter((value) => !needle || value.name.toLowerCase().includes(needle))
  const name = option?.name ?? main.name
  const value = option?.value ?? selected?.name
  const renamedName = option !== undefined && option.name !== main.name
  const renamedValue = option !== undefined && selected !== undefined && option.value !== selected.name

  const pick = (subId: string | null) => {
    onPick(subId)
    setOpen(false)
    setQuery('')
  }
  const finish = (field: 'name' | 'value', text: string | null) => {
    setEditing(null)
    if (text !== null && text !== (field === 'name' ? name : value)) onRename({ [field]: text })
  }
  // A rename lives on the picked option, so there is nothing to rename before a value is chosen.
  const controls = (field: 'name' | 'value', renamed: boolean, original: string | undefined) =>
    disabled || !option ? null : (
      <>
        <button type="button" className="btn g xs i" aria-label={`${t('rename')}: ${field === 'name' ? name : value}`} title={t('rename')} onClick={() => setEditing(field)}>
          <Pencil size={12} />
        </button>
        {renamed && original !== undefined ? (
          <button type="button" className="btn g xs i" aria-label={`${t('resetName')}: ${original}`} title={`${t('resetName')}: ${original}`} onClick={() => onRename({ [field]: original })}>
            <Restore size={12} />
          </button>
        ) : null}
      </>
    )

  return (
    <div className="row" style={{ gap: 12, flexWrap: 'wrap', minHeight: 36 }}>
      <span className="row m" style={{ flex: `0 0 ${NAME_WIDTH}px`, gap: 2, minWidth: 0, color: renamedName ? 'var(--ac)' : undefined }}>
        {editing === 'name' ? (
          <RenameInput text={name} label={`${t('rename')}: ${name}`} onDone={(text) => finish('name', text)} />
        ) : (
          <>
            <span className="ell" title={name}>
              {name}
            </span>
            {controls('name', renamedName, main.name)}
          </>
        )}
      </span>
      <span className="row" ref={ref} style={{ position: 'relative', gap: 2, minWidth: VALUE_WIDTH }}>
        {editing === 'value' ? (
          <RenameInput text={value ?? ''} label={`${t('rename')}: ${value ?? ''}`} onDone={(text) => finish('value', text)} />
        ) : (
          <>
            <button
              type="button"
              className={`chsel${open ? ' on' : ''}`}
              style={value ? (renamedValue ? { color: 'var(--ac)' } : undefined) : { color: 'var(--fg3)' }}
              aria-haspopup="listbox"
              aria-expanded={open}
              aria-label={name}
              disabled={disabled}
              onClick={() => setOpen((current) => !current)}
            >
              {value ?? '—'}
              <ChevronDown size={13} />
            </button>
            {controls('value', renamedValue, selected?.name)}
          </>
        )}
        {open ? (
          <div className="menu" role="listbox" aria-label={main.name} style={{ position: 'absolute', top: 36, left: 0, width: 340, zIndex: 20 }}>
            <div className="mlab">{t('appliesToLine', { name })}</div>
            {values.length > 6 ? (
              <label className="search sm" style={{ margin: '2px 4px 6px', height: 36 }}>
                <Search size={15} />
                <input
                  autoFocus
                  value={query}
                  placeholder={t('searchValues')}
                  aria-label={t('searchValues')}
                  onChange={(event) => setQuery(event.target.value)}
                  style={{ flex: 1, border: 0, outline: 0, background: 'none', font: 'inherit', color: 'var(--fg)', minWidth: 0 }}
                />
              </label>
            ) : null}
            <div style={{ maxHeight: 280, overflow: 'auto' }}>
              {needle ? null : (
                <button type="button" role="option" aria-selected={!selected} className="mi" style={{ width: '100%', border: 0, background: 'none', textAlign: 'left' }} onClick={() => pick(null)}>
                  <span className="sp">—</span>
                  <span style={{ width: 16, color: 'var(--ac)' }}>{selected ? null : <Check size={15} />}</span>
                </button>
              )}
              {shown.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={item.id === selectedId}
                  className={`mi${item.id === selectedId ? ' on' : ''}`}
                  style={{ width: '100%', border: 0, background: item.id === selectedId ? undefined : 'none', textAlign: 'left' }}
                  onClick={() => pick(item.id)}
                >
                  <span className="sp">{item.name}</span>
                  <span className="r2 num">{hint(item)}</span>
                  <span style={{ width: 16, color: 'var(--ac)' }}>{item.id === selectedId ? <Check size={15} /> : null}</span>
                </button>
              ))}
              {shown.length === 0 ? <div className="xs m" style={{ padding: '8px 10px' }}>{t('noValues')}</div> : null}
            </div>
          </div>
        ) : null}
      </span>
      {option && price !== null ? <OptionPriceCell option={option} price={price} disabled={disabled} onPrice={onPrice} /> : null}
      {option && price === null && priced ? <span style={{ width: PRICE_WIDTH }} /> : null}
    </div>
  )
}

/** The popup to pick a catalog line, with a search over name and description (client point 2b). */
export const LinePickerDialog = ({
  detail,
  currentId,
  onPick,
  onPickMany,
  onClose,
}: {
  detail: ProductFamilyDetail
  currentId: string | null
  /** Changing one line: it picks a single catalog line. */
  onPick?: (line: ProductLine) => void
  /** Adding lines: it ticks any number of catalog lines and adds them together. */
  onPickMany?: (lines: ProductLine[]) => void
  onClose: () => void
}) => {
  const t = useTranslations('v2.editor')
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<string | null>(currentId)
  const [ticked, setTicked] = useState<string[]>([])
  const multiple = onPickMany !== undefined
  const needle = query.trim().toLowerCase()
  const lines = useMemo(
    () => detail.lines.filter((line) => !needle || `${line.name} ${line.description ?? ''}`.toLowerCase().includes(needle)),
    [detail.lines, needle],
  )
  const confirm = () => {
    if (multiple) {
      // In the catalog's order, whatever order they were ticked in.
      const picked = detail.lines.filter((candidate) => ticked.includes(candidate.id))
      if (picked.length > 0) onPickMany(picked)
      return
    }
    const line = detail.lines.find((candidate) => candidate.id === chosen)
    if (line) onPick?.(line)
  }
  const toggle = (id: string) => setTicked((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]))
  const isChosen = (id: string) => (multiple ? ticked.includes(id) : chosen === id)

  return (
    <div className="scrim" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="dlg" role="dialog" aria-modal="true" aria-labelledby="v2-line-picker-title" style={{ width: 620, maxHeight: '86vh' }}>
        <div className="dh">
          <div className="col sp">
            <h2 className="h2" id="v2-line-picker-title">
              {t('pickLine')}
            </h2>
            <p className="sub" style={{ marginTop: 4 }}>
              {detail.family.name}
            </p>
          </div>
          <button type="button" className="btn g sm i" aria-label={t('close')} onClick={onClose}>
            <X size={17} />
          </button>
        </div>
        <div className="db" style={{ minHeight: 0, overflow: 'hidden' }}>
          <label className="search sm" style={{ flex: 'none' }}>
            <Search size={17} />
            <input
              autoFocus
              value={query}
              placeholder={t('searchLines')}
              aria-label={t('searchLines')}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || lines.length !== 1) return
                if (!multiple) return onPick?.(lines[0]!)
                // The one match joins the lines already ticked.
                onPickMany(detail.lines.filter((candidate) => ticked.includes(candidate.id) || candidate.id === lines[0]!.id))
              }}
              style={{ flex: 1, border: 0, outline: 0, background: 'none', font: 'inherit', color: 'var(--fg)', minWidth: 0 }}
            />
          </label>
          <div className="lst" role="listbox" aria-multiselectable={multiple} aria-label={t('pickLine')} style={{ overflow: 'auto', minHeight: 0, maxHeight: '52vh' }}>
            {lines.map((line) => (
              <button
                key={line.id}
                type="button"
                role="option"
                aria-selected={isChosen(line.id)}
                className="lr"
                style={{
                  minHeight: 56,
                  width: '100%',
                  textAlign: 'left',
                  border: 0,
                  borderBottom: '1px solid var(--l1)',
                  background: isChosen(line.id) ? 'var(--acs)' : 'none',
                  borderRadius: isChosen(line.id) ? 12 : 0,
                  cursor: 'pointer',
                }}
                onClick={() => (multiple ? toggle(line.id) : setChosen(line.id))}
                onDoubleClick={multiple ? undefined : () => onPick?.(line)}
              >
                {multiple ? (
                  <span className={`cb${isChosen(line.id) ? ' on' : ''}`}>{isChosen(line.id) ? <Check size={13} /> : null}</span>
                ) : (
                  <span className={`rd${isChosen(line.id) ? ' on' : ''}`} />
                )}
                <span className="col sp" style={{ minWidth: 0 }}>
                  <span className="ell">{line.name}</span>
                  {line.description ? <span className="xs m ell">{line.description}</span> : null}
                </span>
                <span className="xs m">{line.unitSymbol}</span>
              </button>
            ))}
            {lines.length === 0 ? <div className="s m" style={{ padding: '24px 0', textAlign: 'center' }}>{t('noLines')}</div> : null}
          </div>
        </div>
        <div className="df">
          <span className="s m sp">{t('linesCount', { count: detail.lines.length })}</span>
          <button type="button" className="btn o" onClick={onClose}>
            {t('cancel')}
          </button>
          <button type="button" className="btn p" disabled={multiple ? ticked.length === 0 : !chosen} onClick={confirm}>
            {multiple ? t('addLines', { count: ticked.length }) : t('useLine')}
          </button>
        </div>
      </div>
    </div>
  )
}

type BreakdownEntry = ReturnType<typeof useQuoteEditor>['breakdowns'][string]

/** The price breakdown worked out for the line as it is now (not an earlier state, or the draft behind an old revision). */
const useLineBreakdown = (line: QuoteLine, productFamilyId: string | undefined): BreakdownEntry | undefined => {
  const { breakdowns } = useQuoteEditor()
  const entry = breakdowns[line.id]
  const current = productFamilyId && entry?.key === catalogPricingKey(productFamilyId, line) ? entry : undefined
  // While an edit is being priced the last worked-out breakdown stays, so the rows do not jump; but only
  // for the same catalog line and size (another line's prices would be wrong for this one).
  const shape = JSON.stringify([productFamilyId, line.productLineId, line.widthMm, line.heightMm])
  const lastGood = useRef<{ shape: string; entry: BreakdownEntry } | undefined>(undefined)
  if (current && !('error' in current)) lastGood.current = { shape, entry: current }
  return current ?? (lastGood.current?.shape === shape ? lastGood.current.entry : undefined)
}

/** What a picked option adds per piece: the amount typed in for it, else the price list's. */
const optionAmount = (breakdown: { options: { subCharacteristicId: string; price: number }[] }, option: QuoteLine['options'][number]): number | null =>
  option.manualPrice ?? breakdown.options.find((listed) => listed.subCharacteristicId === option.subCharacteristicId)?.price ?? null

/**
 * The line's price worked out in words: the base and what each option adds (their amounts are on the
 * characteristic rows above, where they can be typed over), then the row's quantity, extra and discount,
 * ending on the row's own total.
 */
const PriceBreakdown = ({
  line,
  entry,
  disabled,
  onChange,
}: {
  line: QuoteLine
  entry: BreakdownEntry | undefined
  disabled: boolean
  onChange: (patch: Partial<QuoteLine>) => void
}) => {
  const t = useTranslations('v2.editor')
  const euro = useEuro()
  const strip = { gap: 8, marginTop: 12, flexWrap: 'wrap', padding: '10px 12px', borderRadius: 10, background: 'var(--raise)', boxShadow: 'inset 0 0 0 1px var(--l1)' } as const

  if (line.priceMode === 'manual') {
    return (
      <div className="row s" style={strip}>
        <Info size={14} />
        <span className="m sp">{t('breakdownManualLine')}</span>
        {disabled ? null : (
          <button type="button" className="chtog" style={{ color: 'var(--ac)', textDecoration: 'underline', textUnderlineOffset: 3 }} onClick={() => onChange({ priceMode: 'catalog' })}>
            {t('backToListPrice')}
          </button>
        )}
      </div>
    )
  }
  if (!entry || 'error' in entry) {
    return (
      <div className="row s" style={{ ...strip, color: entry ? 'var(--er)' : 'var(--fg2)' }}>
        {entry ? <Warning size={14} /> : null}
        {entry && 'error' in entry ? entry.error : t('breakdownLoading')}
      </div>
    )
  }
  const { breakdown } = entry

  return (
    <div className="row s" style={strip}>
      <span className="m">{t('pricePerPiece')}</span>
      <span className="m">{t('base')}</span>
      <span className="num">{euro(breakdown.line)}</span>
      {line.options.map((option) => {
        const amount = optionAmount(breakdown, option)
        return (
          <span key={option.subCharacteristicId} className="row" style={{ gap: 6 }}>
            <span className="m">+ {option.name}</span>
            <span className="num">{amount === null ? '—' : euro(amount)}</span>
          </span>
        )
      })}
      <span className="m">=</span>
      <b className="num" style={{ fontWeight: 500 }}>
        {euro(line.unitPrice)}
      </b>
      <span className="m">
        × {t('qty')} <span className="num">{line.quantity}</span> · {t('markup')} <span className="num">{formatMarkup(line.extraMarkupPct)}</span> · {t('discount')}{' '}
        <span className="num">{formatPercent(line.discountPct)}</span> =
      </span>
      <span className="m">{t('total')}</span>
      <b className="num" style={{ fontWeight: 500 }}>
        {euro(lineTotal(line))}
      </b>
    </div>
  )
}

const RowMenu = ({
  line,
  fromCatalog,
  onChange,
  onDuplicate,
  onDelete,
}: {
  line: QuoteLine
  fromCatalog: boolean
  onChange: (patch: Partial<QuoteLine>) => void
  onDuplicate: () => void
  onDelete: () => void
}) => {
  const t = useTranslations('v2.editor')
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, () => setOpen(false))
  const item = (label: string, Icon: typeof Copy, action: () => void, danger = false) => (
    <button
      type="button"
      role="menuitem"
      className={`mi${danger ? ' dg' : ''}`}
      style={{ width: '100%', border: 0, background: 'none' }}
      onClick={() => {
        setOpen(false)
        action()
      }}
    >
      <Icon size={16} />
      {label}
    </button>
  )
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="btn g xs i" aria-label={t('lineActions')} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <More size={16} />
      </button>
      {open ? (
        <div className="menu" role="menu" style={{ position: 'absolute', right: 0, top: 32, zIndex: 20, width: 240 }}>
          {line.priceMode === 'manual' && fromCatalog && !line.locked ? item(t('backToListPrice'), Restore, () => onChange({ priceMode: 'catalog' })) : null}
          {line.locked ? null : item(line.isAlternative ? t('countInSubtotal') : t('markAlternative'), Layers, () => onChange({ isAlternative: !line.isAlternative }))}
          {item(line.locked ? t('unlock') : t('lock'), Lock, () => onChange({ locked: !line.locked }))}
          {item(t('duplicateLine'), Copy, onDuplicate)}
          {line.locked ? null : (
            <>
              <div className="msep" />
              {item(t('deleteLine'), Trash, onDelete, true)}
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}

interface V2LineRowProps {
  line: QuoteLine
  detail: ProductFamilyDetail | undefined
  onChange: (line: QuoteLine) => void
  onDelete: () => void
  onDuplicate: () => void
  dragHandleProps: HTMLAttributes<HTMLElement>
  setNodeRef: (node: HTMLElement | null) => void
  style: React.CSSProperties
}

/** One line of a family table, with its characteristics panel below when open. */
export const V2LineRow = ({ line, detail, onChange, onDelete, onDuplicate, dragHandleProps, setNodeRef, style }: V2LineRowProps) => {
  const t = useTranslations('v2.editor')
  const euro = useEuro()
  const format = useFormatter()
  const area = lineTotalM2(line)
  const { readOnly, priceErrors, pricing, breakdowns, requestBreakdown } = useQuoteEditor()
  const [expanded, setExpanded] = useState(false)
  const [picking, setPicking] = useState(false)

  const disabled = readOnly || line.locked
  const characteristics = detail ? lineCharacteristics(detail, line.productLineId) : []
  const fromCatalog = line.productLineId !== null && detail !== undefined
  const priceError = priceErrors[line.id]
  const update = (patch: Partial<QuoteLine>) => onChange({ ...line, ...patch })
  const summary = line.options.map((option) => `${option.name}: ${option.value}`).join(' · ')

  const chooseLine = (catalogLine: ProductLine) => {
    setPicking(false)
    if (catalogLine.id === line.productLineId) return
    update({
      productLineId: catalogLine.id,
      name: catalogLine.name,
      unit: catalogLine.unitSymbol,
      options: [],
      priceMode: 'catalog',
      installationHours: catalogLine.installationHoursPerUnit == null ? null : Number(catalogLine.installationHoursPerUnit),
    })
  }

  const chooseOption = (main: Characteristic, values: Characteristic[], subId: string | null) => {
    const others = line.options.filter((option) => option.characteristicId !== main.id)
    const sub = values.find((value) => value.id === subId)
    // A characteristic renamed in this quote keeps its name when another value is picked.
    const name = line.options.find((option) => option.characteristicId === main.id)?.name ?? main.name
    update({ options: sub ? [...others, { characteristicId: main.id, subCharacteristicId: sub.id, name, value: sub.name }] : others })
  }
  const entry = useLineBreakdown(line, detail?.family.id)
  const priced = fromCatalog && !!line.widthMm && !!line.heightMm
  const breakdown = priced && line.priceMode === 'catalog' && entry && !('error' in entry) ? entry.breakdown : undefined
  // An option whose characteristic the catalog no longer lists has no row of its own, so its price sits in the fallback row.
  const fallbackPrice = (worked: NonNullable<typeof breakdown>, option: LineOption) => {
    const amount = optionAmount(worked, option)
    return amount === null ? null : <OptionPriceCell option={option} price={amount} disabled={disabled} onPrice={(price) => setOptionPrice(option.characteristicId, price)} />
  }
  const setOptionPrice = (characteristicId: string, manualPrice: number | null) =>
    update({ options: line.options.map((option) => (option.characteristicId === characteristicId ? { ...option, manualPrice } : option)) })
  const renameOption = (characteristicId: string, patch: Partial<Pick<QuoteLine['options'][number], 'name' | 'value'>>) =>
    update({ options: line.options.map((option) => (option.characteristicId === characteristicId ? { ...option, ...patch } : option)) })

  const canExpand = characteristics.length > 0 || line.options.length > 0

  // A line as saved has no breakdown yet: fetch it when its panel opens. While editing, the live pricing
  // keeps it current; read-only (an old revision), the line's own state is priced instead.
  const breakdownKey = breakdowns[line.id]?.key
  useEffect(() => {
    if (!expanded || !detail || !line.productLineId || line.priceMode !== 'catalog') return
    if (breakdownKey === undefined || (readOnly && breakdownKey !== catalogPricingKey(detail.family.id, line))) requestBreakdown(detail.family.id, line)
  }, [expanded, detail, line, readOnly, breakdownKey, requestBreakdown])

  return (
    <>
      <tr ref={setNodeRef} style={style} className={[expanded ? 'ex' : '', line.isAlternative ? 'alt' : ''].join(' ')}>
        <td style={{ width: 34, paddingLeft: 12 }}>
          {readOnly ? null : (
            <span className="grip" {...dragHandleProps} aria-label={t('dragLine')}>
              <Grip size={16} />
            </span>
          )}
        </td>
        <td className="num m s" style={{ width: 52 }}>
          <input
            className="cell num"
            style={{ width: 44, minWidth: 0, justifyContent: 'center', textAlign: 'center', boxShadow: 'none', background: 'none' }}
            value={line.code}
            maxLength={10}
            aria-label={t('pos')}
            disabled={disabled}
            onChange={(event) => update({ code: event.target.value })}
          />
        </td>
        <td style={{ position: 'relative', paddingTop: 8, paddingBottom: 8 }}>
          {fromCatalog ? (
            <div className="row" style={{ gap: 6, maxWidth: 260 }}>
              <span className="ell">{line.name}</span>
              {line.isAlternative ? (
                <span className="bd" style={{ height: 20, fontSize: 11, flex: 'none' }}>
                  {t('alternativeLine')}
                </span>
              ) : null}
              {disabled ? null : (
                <button type="button" className="btn g xs i" aria-label={t('changeLine')} title={t('changeLine')} onClick={() => setPicking(true)}>
                  <Pencil size={13} />
                </button>
              )}
            </div>
          ) : (
            <input
              className="inp f"
              style={{ height: 32, maxWidth: 360, fontSize: 14, width: '100%' }}
              value={line.name}
              placeholder={t('lineNamePlaceholder')}
              aria-label={t('lineName')}
              disabled={disabled}
              onChange={(event) => update({ name: event.target.value })}
            />
          )}
          {canExpand ? (
            <div className="xs m ell" style={{ maxWidth: 260 }}>
              <button type="button" className="chtog" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
                {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                {expanded ? t('hideCharacteristics') : t('characteristics')}
              </button>
              {!expanded && summary ? (
                <>
                  <span className="xs m"> · </span>
                  {summary}
                </>
              ) : null}
            </div>
          ) : null}
          {priceError ? (
            <div className="row xs" style={{ gap: 4, color: 'var(--er)', marginTop: 2 }}>
              <Warning size={13} />
              <span className="ell" style={{ maxWidth: 360 }} title={priceError}>
                {priceError}
              </span>
            </div>
          ) : null}
        </td>
        <td className="ct num">
          <NumberCell
            value={line.quantity}
            format={formatPlain}
            parse={(text) => Math.max(1, Math.round(parseDecimal(text)) || 1)}
            label={t('qty')}
            disabled={disabled}
            width={46}
            className="ct"
            onCommit={(value) => update({ quantity: value ?? 1 })}
          />
        </td>
        <td className="num s" style={{ whiteSpace: 'nowrap' }}>
          <NumberCell value={line.widthMm} format={formatPlain} parse={parseSize} label={t('width')} disabled={disabled} onCommit={(widthMm) => update({ widthMm })} />
          <span className="m" style={{ margin: '0 4px' }}>
            ×
          </span>
          <NumberCell value={line.heightMm} format={formatPlain} parse={parseSize} label={t('height')} disabled={disabled} onCommit={(heightMm) => update({ heightMm })} />
        </td>
        <td className="rt num s m">{area === null ? '—' : format.number(area, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
        <td className="rt num">
          <div className="col" style={{ alignItems: 'flex-end', gap: 2 }}>
            <span className="row" style={{ gap: 4, color: line.priceMode === 'manual' && fromCatalog ? 'var(--ac)' : undefined }}>
              {line.priceMode === 'manual' && fromCatalog ? <Pencil size={11} /> : null}
              <NumberCell
                value={line.unitPrice}
                format={formatPrice}
                parse={(text) => Math.max(0, parseDecimal(text) || 0)}
                label={t('unitPrice')}
                disabled={disabled}
                width={86}
                className={pricing.has(line.id) ? 'm3' : ''}
                onCommit={(unitPrice) => update({ unitPrice: unitPrice ?? 0, priceMode: 'manual' })}
              />
            </span>
          </div>
        </td>
        <td className="rt num">
          <NumberCell
            value={line.extraMarkupPct}
            format={formatMarkup}
            parse={(text) => {
              const parsed = parseDecimal(text)
              return Number.isNaN(parsed) ? 0 : Math.max(100, parsed) - 100
            }}
            label={t('markup')}
            disabled={disabled}
            width={50}
            onCommit={(value) => update({ extraMarkupPct: value ?? 0 })}
          />
        </td>
        <td className="rt num s m">{euro(lineMarkedUpUnitPrice(line))}</td>
        <td className="rt num">
          <NumberCell
            value={line.discountPct}
            format={formatPercent}
            parse={(text) => Math.min(100, Math.max(0, parseDecimal(text) || 0))}
            label={t('discount')}
            disabled={disabled}
            width={50}
            onCommit={(value) => update({ discountPct: value ?? 0 })}
          />
        </td>
        <td className="rt num" style={{ fontWeight: 400 }}>
          {euro(lineTotal(line))}
        </td>
        <td className="rt">
          <select
            className="cell num"
            style={{ width: 64 }}
            value={line.vatRate}
            disabled={disabled}
            aria-label={t('vatHeader')}
            onChange={(event) => update({ vatRate: event.target.value as VatRate })}
          >
            {vatRateSchema.options.map((rate) => (
              <option key={rate} value={rate}>
                {rate}
              </option>
            ))}
          </select>
        </td>
        <td className="rt num">
          <NumberCell
            value={line.installationHours}
            format={formatPlain}
            parse={(text) => {
              const hours = parseDecimal(text)
              return Number.isFinite(hours) ? Math.min(100_000, Math.max(0, hours)) : null
            }}
            label={t('hours')}
            disabled={disabled}
            width={56}
            onCommit={(installationHours) => update({ installationHours })}
          />
        </td>
        <td style={{ width: 36, padding: '0 6px 0 0' }}>
          {readOnly ? null : <RowMenu line={line} fromCatalog={fromCatalog} onChange={update} onDuplicate={onDuplicate} onDelete={onDelete} />}
        </td>
      </tr>
      {expanded ? (
        <tr className="ex-panel">
          <td />
          <td />
          <td colSpan={12} style={{ padding: '0 10px 16px' }}>
            <div className="col" style={{ gap: 4 }}>
              {breakdown ? (
                <div className="row" style={{ gap: 12, flexWrap: 'wrap', minHeight: 36 }}>
                  <span className="m" style={{ flex: `0 0 ${NAME_WIDTH}px` }}>
                    {t('base')}
                  </span>
                  <span style={{ minWidth: VALUE_WIDTH }} />
                  <span className="num" style={{ width: PRICE_WIDTH, textAlign: 'right', paddingRight: 10 }}>
                    {euro(breakdown.line)}
                  </span>
                </div>
              ) : null}
              {characteristics.map(({ main, values }) => {
                const picked = line.options.find((option) => option.characteristicId === main.id)
                return (
                  <OptionPicker
                    key={main.id}
                    main={main}
                    values={values}
                    option={picked}
                    price={breakdown && picked ? optionAmount(breakdown, picked) : null}
                    priced={breakdown !== undefined}
                    disabled={disabled}
                    onPick={(subId) => chooseOption(main, values, subId)}
                    onRename={(patch) => renameOption(main.id, patch)}
                    onPrice={(price) => setOptionPrice(main.id, price)}
                  />
                )
              })}
              {characteristics.length === 0
                ? line.options.map((option) => (
                    <div key={option.characteristicId} className="row" style={{ gap: 12, flexWrap: 'wrap', minHeight: 36 }}>
                      <span className="m" style={{ flex: `0 0 ${NAME_WIDTH}px` }}>
                        {option.name}
                      </span>
                      <span style={{ minWidth: VALUE_WIDTH }}>{option.value}</span>
                      {breakdown ? fallbackPrice(breakdown, option) : null}
                    </div>
                  ))
                : null}
              {breakdown && !disabled ? <span className="xs m">{t('breakdownHint')}</span> : null}
            </div>
            {fromCatalog && detail && line.widthMm && line.heightMm ? (
              <PriceBreakdown line={line} entry={entry} disabled={disabled} onChange={update} />
            ) : null}
          </td>
        </tr>
      ) : null}
      {picking && detail ? (
        <V2Portal>
          <LinePickerDialog detail={detail} currentId={line.productLineId} onPick={chooseLine} onClose={() => setPicking(false)} />
        </V2Portal>
      ) : null}
    </>
  )
}
