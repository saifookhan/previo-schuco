'use client'

import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { familyTotal, priceValidityToday, type QuoteFamily, type QuoteLine } from '@schuco/contracts'
import { useTranslations } from 'next-intl'
import { useState, type HTMLAttributes } from 'react'

import { familySpecifications, newCatalogLine, newManualLine, nextLineCode } from '@/components/quote-editor/catalog'
import { useQuoteEditor } from '@/components/quote-editor/context'
import { newLocalId, reorderOnDrop, useDragSensors, useSortableItem } from '@/components/quote-editor/shared'
import type { ProductLine } from '@/types/product-family'

import { useEuro } from '../format'
import { ArrowUp, Box, ChevronDown, ChevronUp, Copy, Grip, Layers, More, Pencil, Plus, Trash } from '../icons'
import { V2Portal } from '../portal'
import { useDismiss } from '../use-dismiss'
import { ValidityBadge } from '../validity-badge'
import { LinePickerDialog, V2LineRow } from './v2-line-row'

const SortableLine = (props: Omit<Parameters<typeof V2LineRow>[0], 'dragHandleProps' | 'setNodeRef' | 'style'>) => {
  const { setNodeRef, style, handleProps } = useSortableItem(props.line.id)
  return <V2LineRow {...props} setNodeRef={setNodeRef} style={style} dragHandleProps={handleProps} />
}

const FamilyMenu = ({
  family,
  onChange,
  onRename,
  onDuplicate,
  onDelete,
  onMove,
  canMoveUp,
  canMoveDown,
}: {
  family: QuoteFamily
  onChange: (family: QuoteFamily) => void
  onRename: () => void
  onDuplicate: () => void
  onDelete: () => void
  onMove: (direction: -1 | 1) => void
  canMoveUp: boolean
  canMoveDown: boolean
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
      <button type="button" className="btn g sm i" aria-label={t('familyActions')} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <More size={17} />
      </button>
      {open ? (
        <div className="menu" role="menu" style={{ position: 'absolute', right: 0, top: 40, zIndex: 20, width: 260 }}>
          {item(t('renameFamily'), Pencil, onRename)}
          {item(family.isAlternative ? t('countFamilyInTotal') : t('markFamilyAlternative'), Layers, () => onChange({ ...family, isAlternative: !family.isAlternative }))}
          {item(t('duplicateFamily'), Copy, onDuplicate)}
          {canMoveUp ? item(t('moveUp'), ArrowUp, () => onMove(-1)) : null}
          {canMoveDown ? item(t('moveDown'), ChevronDown, () => onMove(1)) : null}
          <div className="msep" />
          {item(t('deleteFamily'), Trash, onDelete, true)}
        </div>
      ) : null}
    </div>
  )
}

interface V2FamilyCardProps {
  family: QuoteFamily
  onChange: (family: QuoteFamily) => void
  onDelete: () => void
  onDuplicate: () => void
  onMove: (direction: -1 | 1) => void
  canMoveUp: boolean
  canMoveDown: boolean
  dragHandleProps: HTMLAttributes<HTMLElement>
}

/** One product family: its header with validity and total, the lines table, and "Add line". */
export const V2FamilyCard = ({ family, onChange, onDelete, onDuplicate, onMove, canMoveUp, canMoveDown, dragHandleProps }: V2FamilyCardProps) => {
  const t = useTranslations('v2.editor')
  const tq = useTranslations('quoteEditor')
  const euro = useEuro()
  const sensors = useDragSensors()
  const { readOnly, catalog, familyStatus } = useQuoteEditor()
  const [collapsed, setCollapsed] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(true)
  const [renaming, setRenaming] = useState(false)
  const [addingLine, setAddingLine] = useState(false)
  const detail = family.productFamilyId ? catalog[family.productFamilyId] : undefined
  const status = familyStatus.find((entry) => entry.productFamilyId === family.productFamilyId)
  const hasAlternativeLines = family.lines.some((line) => line.isAlternative)
  const specifications = familySpecifications(family, detail, { code: tq('specProductCode'), brand: tq('specBrand') })

  const setLines = (update: (lines: QuoteLine[]) => QuoteLine[]) => onChange({ ...family, lines: update(family.lines) })

  const addLine = () => {
    if (detail && detail.lines.length > 0) setAddingLine(true)
    else setLines((lines) => [...lines, newManualLine(nextLineCode(family))])
  }
  const addCatalogLines = (catalogLines: ProductLine[]) => {
    setAddingLine(false)
    if (!detail) return
    // Each new line takes the next free position, after the ones just added.
    setLines((lines) => {
      const all = [...lines]
      for (const catalogLine of catalogLines) all.push(newCatalogLine({ ...detail, lines: [catalogLine] }, nextLineCode({ ...family, lines: all })))
      return all
    })
  }

  const meta = [family.category || detail?.family.category, detail ? `v${detail.family.version}` : null, t('linesCount', { count: family.lines.length })]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="fam">
      <div className="fh">
        {readOnly ? null : (
          <span className="grip" {...dragHandleProps} aria-label={t('dragFamily')}>
            <Grip size={16} />
          </span>
        )}
        <span className="th" style={{ width: 44, height: 44 }}>
          <Box size={19} />
        </span>
        <div className="col sp" style={{ minWidth: 0 }}>
          {renaming ? (
            <input
              className="inp f"
              autoFocus
              style={{ height: 32, maxWidth: 420, fontSize: 15 }}
              defaultValue={family.name}
              aria-label={t('familyName')}
              onBlur={(event) => {
                setRenaming(false)
                const name = event.target.value.trim()
                if (name && name !== family.name) onChange({ ...family, name })
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') (event.target as HTMLInputElement).blur()
                if (event.key === 'Escape') setRenaming(false)
              }}
            />
          ) : (
            <span className="ttl ell">{family.name || t('unnamedFamily')}</span>
          )}
          <span className="row xs m" style={{ gap: 8, flexWrap: 'wrap' }}>
            {meta}
            {family.isAlternative ? (
              <span className="bd" style={{ height: 20, fontSize: 11 }}>
                {t('alternativeFamily')}
              </span>
            ) : null}
            {status ? <ValidityBadge status={status.status} priceValidTo={status.priceValidTo} today={priceValidityToday()} /> : null}
          </span>
        </div>
        <span className="col" style={{ alignItems: 'flex-end', marginRight: 6 }}>
          <span className="xs m">{t('familyTotal')}</span>
          <span className="num" style={{ fontSize: 16 }}>
            {euro(familyTotal(family))}
          </span>
        </span>
        <button type="button" className="btn g sm i" aria-label={collapsed ? t('expand') : t('collapse')} aria-expanded={!collapsed} onClick={() => setCollapsed((v) => !v)}>
          {collapsed ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
        </button>
        {readOnly ? null : (
          <FamilyMenu
            family={family}
            onChange={onChange}
            onRename={() => setRenaming(true)}
            onDuplicate={onDuplicate}
            onDelete={() => window.confirm(t('deleteFamilyConfirm', { name: family.name })) && onDelete()}
            onMove={onMove}
            canMoveUp={canMoveUp}
            canMoveDown={canMoveDown}
          />
        )}
      </div>
      {collapsed ? null : (
        <>
          <div className="col" style={{ gap: 10, padding: '4px 14px 12px' }}>
            <button
              type="button"
              className="row xs m"
              aria-expanded={detailsOpen}
              style={{ gap: 6, border: 0, background: 'none', font: 'inherit', textTransform: 'uppercase', letterSpacing: '.06em', cursor: 'pointer', padding: '6px 0' }}
              onClick={() => setDetailsOpen((open) => !open)}
            >
              {tq('detailsAndSpecs')}
              {detailsOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {detailsOpen ? (
              <>
                <input
                  className="inp"
                  value={family.category}
                  disabled={readOnly}
                  maxLength={200}
                  placeholder={tq('categoryPlaceholder')}
                  aria-label={tq('category')}
                  onChange={(event) => onChange({ ...family, category: event.target.value })}
                />
                <textarea
                  className="inp"
                  rows={3}
                  value={family.description}
                  disabled={readOnly}
                  maxLength={10_000}
                  placeholder={tq('descriptionPlaceholder')}
                  aria-label={tq('description')}
                  style={{ height: 'auto', padding: '10px 12px', resize: 'vertical' }}
                  onChange={(event) => onChange({ ...family, description: event.target.value })}
                />
                <textarea
                  className="inp"
                  rows={2}
                  value={family.notes}
                  disabled={readOnly}
                  maxLength={10_000}
                  placeholder={tq('notesPlaceholder')}
                  aria-label={tq('notes')}
                  style={{ height: 'auto', padding: '10px 12px', resize: 'vertical' }}
                  onChange={(event) => onChange({ ...family, notes: event.target.value })}
                />
                {specifications.length > 0 ? (
                  <div className="v2-specs" role="table" aria-label={tq('detailsAndSpecs')}>
                    {specifications.map((row) => (
                      <div key={`${row.kind}-${row.label}-${row.value}`} role="row" className={`sr ${row.kind}`}>
                        <span role="cell">{row.label}</span>
                        {row.kind === 'detail' ? <span role="cell">{row.positions}</span> : null}
                        <span role="cell">{row.value}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
          {/* DndContext renders a live region <div>, so it wraps the table rather than sitting inside it. */}
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(event) => setLines((lines) => reorderOnDrop(lines, event))}>
          <div className="qtw">
          <table className="qt">
            <thead>
              <tr>
                <th style={{ paddingLeft: 12 }} />
                <th>{t('pos')}</th>
                <th>{t('line')}</th>
                <th className="ct">{t('qty')}</th>
                <th>{t('size')}</th>
                <th className="rt" title={t('areaHint')}>
                  {t('area')}
                </th>
                <th className="rt">{t('unitPrice')}</th>
                <th className="rt" title={t('markupHint')}>
                  {t('markup')}
                </th>
                <th className="rt" title={t('markedUpHint')}>
                  {t('markedUp')}
                </th>
                <th className="rt">{t('discount')}</th>
                <th className="rt">{t('total')}</th>
                <th className="rt">{t('vatHeader')}</th>
                <th className="rt" title={t('hoursHint')}>
                  {t('hours')}
                </th>
                <th />
              </tr>
            </thead>
              <SortableContext items={family.lines.map((line) => line.id)} strategy={verticalListSortingStrategy}>
                <tbody>
                  {family.lines.map((line, index) => (
                    <SortableLine
                      key={line.id}
                      line={line}
                      detail={detail}
                      onChange={(updated) => setLines((lines) => lines.map((l) => (l.id === line.id ? updated : l)))}
                      onDelete={() => setLines((lines) => lines.filter((l) => l.id !== line.id))}
                      onDuplicate={() =>
                        setLines((lines) => [...lines.slice(0, index + 1), { ...line, id: newLocalId('l'), code: nextLineCode(family), locked: false }, ...lines.slice(index + 1)])
                      }
                    />
                  ))}
                </tbody>
              </SortableContext>
          </table>
          </div>
          </DndContext>
          <div className="row" style={{ padding: '10px 14px' }}>
            {readOnly ? null : (
              <button type="button" className="btn g sm" onClick={addLine}>
                <Plus size={15} />
                {t('addLine')}
              </button>
            )}
            <span className="sp" />
            {hasAlternativeLines ? <span className="s m">{t('subtotalExcludesAlternatives')}</span> : null}
          </div>
        </>
      )}
      {addingLine && detail ? (
        <V2Portal>
          <LinePickerDialog detail={detail} currentId={null} onPickMany={addCatalogLines} onClose={() => setAddingLine(false)} />
        </V2Portal>
      ) : null}
    </div>
  )
}
