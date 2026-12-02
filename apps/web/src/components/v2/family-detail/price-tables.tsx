'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'

import { useMatrixDraft } from '@/hooks/use-matrix-draft'
import { sanitizeMatrix } from '@/lib/pricing-matrix'

import { Pencil, Plus, X } from '../icons'
import type { PriceTable, PriceTableUser } from './use-price-text'

const cell: React.CSSProperties = { padding: 10, textAlign: 'right', borderTop: '1px solid var(--l1)' }
const head: React.CSSProperties = { padding: 10, background: 'var(--raise)' }
const input: React.CSSProperties = { height: 32, padding: '0 8px', textAlign: 'right', fontSize: 13, width: '100%', minWidth: 0 }

/** Discount, markup and install hours of one line or option that prices with the table. */
const Terms = ({ user, titled }: { user: PriceTableUser; titled: boolean }) => {
  const t = useTranslations('v2.family.prices')
  const format = useFormatter()
  const { item } = user
  const number = (value: string) => format.number(Number(value), { maximumFractionDigits: 2 })
  const terms: [string, string][] = [
    [t('discount'), item.discountPct == null ? '' : `${number(item.discountPct)} %`],
    [t('markup'), item.markupPct == null ? '' : `${number(item.markupPct)} %`],
    [t('hours'), item.installationHoursPerUnit == null ? '' : number(item.installationHoursPerUnit)],
  ]
  // An option without its own terms takes the position's.
  const empty = 'parentId' in item ? t('fromPosition') : '—'
  return (
    <div className="col" style={{ gap: 8 }}>
      {titled ? <span className="s">{user.name}</span> : null}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
        {terms.map(([label, value]) => (
          <div key={label} className="fld">
            <label className="lbl">{label}</label>
            <input className="inp" value={value} placeholder={empty} readOnly aria-label={titled ? `${user.name}: ${label}` : label} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** One price table: the width × height grid, editable in place, and the terms of each line or option that uses it. */
const Table = ({ familyId, table, canEdit, tabs }: { familyId: string; table: PriceTable; canEdit: boolean; tabs: React.ReactNode }) => {
  const t = useTranslations('v2.family.prices')
  const te = useTranslations('productFamilyEdit')
  const format = useFormatter()
  const { draft, saving, error, startEdit, cancel, setWidth, setHeight, setCell, addColumn, addRow, removeColumn, removeRow, save } = useMatrixDraft(familyId, table.matrix)
  const clean = sanitizeMatrix(table.matrix)
  const number = (value: number | null | undefined) => (value == null ? '—' : format.number(value, { maximumFractionDigits: 2 }))
  const columns = draft ? draft.widths.length : clean.widths.length
  const grid: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: `72px repeat(${columns}, minmax(${draft ? 88 : 64}px, 1fr))${draft ? ' 44px' : ''}`,
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: 'inset 0 0 0 1px var(--l1)',
    minWidth: 'fit-content',
  }

  return (
    <>
      <div className="row" style={{ gap: 10 }}>
        {tabs}
        <span className="sp" />
        {canEdit && !draft ? (
          <button type="button" className="btn o sm" onClick={startEdit}>
            <Pencil size={14} />
            {t('edit')}
          </button>
        ) : null}
        {draft ? (
          <>
            <button type="button" className="btn o sm" disabled={saving} onClick={cancel}>
              {te('cancel')}
            </button>
            <button type="button" className="btn p sm" disabled={saving} onClick={() => void save()}>
              {saving ? te('saving') : te('save')}
            </button>
          </>
        ) : null}
      </div>
      <div className="s m">{draft ? te('matrixHint') : t('hint')}</div>
      {error ? (
        <div className="al er">
          <div className="t">{error}</div>
        </div>
      ) : null}

      <div style={{ overflowX: 'auto' }}>
        {draft ? (
          <div style={grid}>
            <span className="xs m" style={head}>
              {t('axes')}
            </span>
            {draft.widths.map((width, c) => (
              <span key={c} className="row" style={{ ...head, gap: 4, padding: 6 }}>
                <input className="inp num" style={input} inputMode="decimal" aria-label={te('widthN', { n: c + 1 })} value={width} onChange={(event) => setWidth(c, event.target.value)} />
                <button type="button" className="btn g xs i" aria-label={`${te('removeColumn')} ${c + 1}`} disabled={draft.widths.length <= 1} onClick={() => removeColumn(c)}>
                  <X size={13} />
                </button>
              </span>
            ))}
            <span style={{ ...head, padding: 6 }}>
              <button type="button" className="btn g xs i" aria-label={te('addColumn')} onClick={addColumn}>
                <Plus size={14} />
              </button>
            </span>
            {draft.heights.map((height, r) => (
              <div key={r} style={{ display: 'contents' }}>
                <span className="row" style={{ ...head, borderTop: '1px solid var(--l1)', gap: 4, padding: 6 }}>
                  <input className="inp num" style={input} inputMode="decimal" aria-label={te('heightN', { n: r + 1 })} value={height} onChange={(event) => setHeight(r, event.target.value)} />
                </span>
                {draft.widths.map((_, c) => (
                  <span key={c} style={{ ...cell, padding: 6 }}>
                    <input
                      className="inp num"
                      style={input}
                      inputMode="decimal"
                      aria-label={te('cellRC', { row: r + 1, column: c + 1 })}
                      value={draft.cells[r]?.[c] ?? ''}
                      onChange={(event) => setCell(r, c, event.target.value)}
                    />
                  </span>
                ))}
                <span className="row" style={{ ...cell, padding: 6, justifyContent: 'center' }}>
                  <button type="button" className="btn g xs i" aria-label={`${te('removeRow')} ${r + 1}`} disabled={draft.heights.length <= 1} onClick={() => removeRow(r)}>
                    <X size={13} />
                  </button>
                </span>
              </div>
            ))}
            <span style={{ ...head, borderTop: '1px solid var(--l1)', padding: 6, gridColumn: '1 / -1' }}>
              <button type="button" className="btn g xs" onClick={addRow}>
                <Plus size={14} />
                {te('addRow')}
              </button>
            </span>
          </div>
        ) : (
          <div style={grid} role="table" aria-label={`T${table.number} · ${table.name}`}>
            <div role="row" style={{ display: 'contents' }}>
              <span className="xs m" style={head} role="columnheader">
                {t('axes')}
              </span>
              {clean.widths.map((width, c) => (
                <span key={c} className="xs m num" style={{ ...head, textAlign: 'right' }} role="columnheader">
                  {width}
                </span>
              ))}
            </div>
            {clean.heights.map((height, r) => (
              <div key={r} role="row" style={{ display: 'contents' }}>
                <span className="xs m num" style={{ ...head, borderTop: '1px solid var(--l1)' }} role="rowheader">
                  {height}
                </span>
                {/* One cell per width, also where a stored row is shorter, so every price stays under its own size. */}
                {clean.widths.map((_, c) => (
                  <span key={c} className="num s" style={cell} role="cell">
                    {number(clean.matrix[r]?.[c])}
                  </span>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {table.users.map((user) => (
        <Terms key={user.item.id} user={user} titled={table.users.length > 1} />
      ))}
    </>
  )
}

/** The design's "Price tables" tab: one width × height table at a time, picked from T1, T2… */
export const PriceTables = ({ familyId, tables, canEdit }: { familyId: string; tables: PriceTable[]; canEdit: boolean }) => {
  const [chosen, setChosen] = useState(tables[0]?.matrix.id ?? null)
  const table = tables.find((item) => item.matrix.id === chosen) ?? tables[0]
  if (!table) return null

  const tabs = (
    <div className="seg" role="tablist" style={{ flexWrap: 'wrap' }}>
      {tables.map((item) => (
        <button
          key={item.matrix.id}
          type="button"
          role="tab"
          aria-selected={item === table}
          className={item === table ? 'on' : undefined}
          style={{ font: 'inherit', cursor: 'pointer' }}
          onClick={() => setChosen(item.matrix.id)}
        >
          T{item.number} · {item.name}
        </button>
      ))}
    </div>
  )

  return (
    <div className="col" style={{ gap: 16 }}>
      {/* Keyed so switching tables drops an unsaved edit of the previous one. */}
      <Table key={table.matrix.id} familyId={familyId} table={table} canEdit={canEdit} tabs={tabs} />
    </div>
  )
}
