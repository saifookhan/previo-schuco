'use client'

import { lineMarkedUpUnitPrice, lineTotal, type QuoteLine } from '@schuco/contracts'
import { useTranslations } from 'next-intl'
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
    setText(format(next))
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
  disabled,
  onPick,
  onRename,
}: {
  main: Characteristic
  values: Characteristic[]
  option: LineOption | undefined
  disabled: boolean
  onPick: (subId: string | null) => void
  onRename: (patch: Partial<Pick<LineOption, 'name' | 'value'>>) => void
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
      <span className="row m" style={{ flex: '0 0 200px', gap: 2, minWidth: 0, color: renamedName ? 'var(--ac)' : undefined }}>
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
      <span className="row" ref={ref} style={{ position: 'relative', gap: 2 }}>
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
    </div>
  )
}

/** The popup to pick a catalog line, with a search over name and description (client point 2b). */
export const LinePickerDialog = ({
  detail,
  currentId,
  onPick,
  onClose,
}: {
  detail: ProductFamilyDetail
  currentId: string | null
  onPick: (line: ProductLine) => void
  onClose: () => void
}) => {
  const t = useTranslations('v2.editor')
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<string | null>(currentId)
  const needle = query.trim().toLowerCase()
  const lines = useMemo(
    () => detail.lines.filter((line) => !needle || `${line.name} ${line.description ?? ''}`.toLowerCase().includes(needle)),
    [detail.lines, needle],
  )
  const confirm = () => {
    const line = detail.lines.find((candidate) => candidate.id === chosen)
    if (line) onPick(line)
  }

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
                if (event.key === 'Enter' && lines.length === 1) onPick(lines[0]!)
              }}
              style={{ flex: 1, border: 0, outline: 0, background: 'none', font: 'inherit', color: 'var(--fg)', minWidth: 0 }}
            />
          </label>
          <div className="lst" role="listbox" aria-label={t('pickLine')} style={{ overflow: 'auto', minHeight: 0, maxHeight: '52vh' }}>
            {lines.map((line) => (
              <button
                key={line.id}
                type="button"
                role="option"
                aria-selected={chosen === line.id}
                className="lr"
                style={{
                  minHeight: 56,
                  width: '100%',
                  textAlign: 'left',
                  border: 0,
                  borderBottom: '1px solid var(--l1)',
                  background: chosen === line.id ? 'var(--acs)' : 'none',
                  borderRadius: chosen === line.id ? 12 : 0,
                  cursor: 'pointer',
                }}
                onClick={() => setChosen(line.id)}
                onDoubleClick={() => onPick(line)}
              >
                <span className={`rd${chosen === line.id ? ' on' : ''}`} />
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
          <button type="button" className="btn p" disabled={!chosen} onClick={confirm}>
            {t('useLine')}
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * "Price per piece": the line's own price plus what each option adds, as the price list gives it.
 * Any option's amount can be typed over (client point 3); a typed one gets a pencil and a way back.
 */
const PriceBreakdown = ({
  line,
  productFamilyId,
  disabled,
  onChange,
}: {
  line: QuoteLine
  productFamilyId: string
  disabled: boolean
  onChange: (patch: Partial<QuoteLine>) => void
}) => {
  const t = useTranslations('v2.editor')
  const euro = useEuro()
  const { breakdowns } = useQuoteEditor()
  // Only one worked out for the line as it is now (not an earlier state, or the draft behind an old revision).
  const entry = breakdowns[line.id]?.key === catalogPricingKey(productFamilyId, line) ? breakdowns[line.id] : undefined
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

  const setOptionPrice = (subId: string, manualPrice: number | null) =>
    onChange({ options: line.options.map((option) => (option.subCharacteristicId === subId ? { ...option, manualPrice } : option)) })

  return (
    <div className="row s" style={strip}>
      <span className="m">{t('pricePerPiece')}</span>
      <span className="m">{t('base')}</span>
      <span className="num">{euro(breakdown.line)}</span>
      {line.options.map((option) => {
        const listed = breakdown.options.find((o) => o.subCharacteristicId === option.subCharacteristicId)
        const manual = option.manualPrice != null
        return (
          <span key={option.subCharacteristicId} className="row" style={{ gap: 6 }}>
            <span className="m">+ {option.name}</span>
            <span className="row" style={{ gap: 2, color: manual ? 'var(--ac)' : undefined }}>
              {manual ? <Pencil size={11} /> : null}
              <NumberCell
                value={option.manualPrice ?? listed?.price ?? null}
                format={formatPrice}
                // An emptied field goes back to the price list's price rather than to € 0.
                parse={(text) => (text.trim() === '' ? null : Math.max(0, parseDecimal(text) || 0))}
                label={t('optionPrice', { name: option.name })}
                disabled={disabled}
                width={84}
                className={manual ? 'v2-manual' : ''}
                onCommit={(value) => setOptionPrice(option.subCharacteristicId, value)}
              />
              {manual && !disabled ? (
                <button type="button" className="btn g xs i" aria-label={t('backToListPrice')} title={t('backToListPrice')} onClick={() => setOptionPrice(option.subCharacteristicId, null)}>
                  <Restore size={13} />
                </button>
              ) : null}
            </span>
          </span>
        )
      })}
      <span className="m">=</span>
      <b className="num" style={{ fontWeight: 500 }}>
        {euro(line.unitPrice)}
      </b>
      {disabled ? null : (
        <span className="xs m" style={{ flexBasis: '100%' }}>
          {t('breakdownHint')}
        </span>
      )}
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
            <div className="row" style={{ gap: 6, maxWidth: 340 }}>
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
            <div className="xs m ell" style={{ maxWidth: 340 }}>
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
        <td style={{ width: 36, padding: '0 6px 0 0' }}>
          {readOnly ? null : <RowMenu line={line} fromCatalog={fromCatalog} onChange={update} onDuplicate={onDuplicate} onDelete={onDelete} />}
        </td>
      </tr>
      {expanded ? (
        <tr className="ex-panel">
          <td />
          <td />
          <td colSpan={9} style={{ padding: '0 10px 16px' }}>
            <div className="col" style={{ gap: 4 }}>
              {characteristics.map(({ main, values }) => (
                <OptionPicker
                  key={main.id}
                  main={main}
                  values={values}
                  option={line.options.find((option) => option.characteristicId === main.id)}
                  disabled={disabled}
                  onPick={(subId) => chooseOption(main, values, subId)}
                  onRename={(patch) => renameOption(main.id, patch)}
                />
              ))}
              {characteristics.length === 0
                ? line.options.map((option) => (
                    <div key={option.characteristicId} className="row" style={{ gap: 12, minHeight: 36 }}>
                      <span className="m" style={{ flex: '0 0 200px' }}>
                        {option.name}
                      </span>
                      {option.value}
                    </div>
                  ))
                : null}
            </div>
            {fromCatalog && detail && line.widthMm && line.heightMm ? (
              <PriceBreakdown line={line} productFamilyId={detail.family.id} disabled={disabled} onChange={update} />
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
