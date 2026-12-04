'use client'

import {
  familyTotal,
  lineTotal,
  quoteTotal,
  type ActivityRow,
  type ClosingBlock,
  type PaymentRow,
  type QuoteDocument,
  type TextKind,
  type VatRate,
} from '@schuco/contracts'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { useQuoteEditor } from '@/components/quote-editor/context'
import { RichTextModule } from '@/components/quote-editor/rich-text-module'
import { htmlPreview, newLocalId } from '@/components/quote-editor/shared'

import { useEuro } from '../format'
import { MenuButton } from '../menu-button'
import { Check, Pencil, Plus, Text, Trash } from '../icons'
import { V2Dialog } from './v2-dialogs'

/** A text module as the design shows it: a soft card with its first words; the pencil opens the editor in place. */
export const TextModuleCard = ({
  label,
  kind,
  html,
  onChange,
  onDelete,
}: {
  label: string
  /** Which of the company's saved texts it can take: opening or closing. */
  kind: TextKind
  html: string
  onChange: (html: string) => void
  onDelete?: () => void
}) => {
  const t = useTranslations('v2.editor')
  const { readOnly, saveTemplate, templates } = useQuoteEditor()
  const saved = templates.filter((template) => template.kind === kind)
  const [editing, setEditing] = useState(false)
  const preview = htmlPreview(html)
  return (
    <div className="soft" style={{ padding: '16px 18px', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
      <span className="m" style={{ marginTop: 2 }}>
        <Text size={17} />
      </span>
      <div className="col sp" style={{ gap: 4, minWidth: 0 }}>
        <span className="xs m">{label}</span>
        {editing ? (
          <div className="v2-rich">
            <RichTextModule html={html} onChange={onChange} onDelete={onDelete} onSaveAsTemplate={(value) => saveTemplate(value, kind)} />
          </div>
        ) : (
          <span style={{ lineHeight: 1.55, color: preview ? undefined : 'var(--fg3)' }}>{preview || t('emptyText')}</span>
        )}
      </div>
      {readOnly || saved.length === 0 ? null : (
        // The text is copied into the quote: editing it here, or in Settings later, leaves the other alone.
        <MenuButton label={<Text size={15} />} className="btn g sm i" align="right" ariaLabel={t('replaceWithSaved')}>
          {(close) => (
            <div style={{ width: 280 }}>
              <div className="xs m" style={{ padding: '8px 12px' }}>
                {t('savedTexts')}
              </div>
              {saved.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  role="menuitem"
                  className="mi"
                  style={{ width: '100%', border: 0, background: 'none', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
                  onClick={() => {
                    close()
                    if (preview && !window.confirm(t('replaceConfirm'))) return
                    onChange(template.html)
                  }}
                >
                  {template.name}
                </button>
              ))}
            </div>
          )}
        </MenuButton>
      )}
      {readOnly ? null : (
        <button type="button" className="btn g sm i" aria-label={editing ? t('done') : t('editText')} aria-pressed={editing} onClick={() => setEditing((v) => !v)}>
          {editing ? <Check size={15} /> : <Pencil size={15} />}
        </button>
      )}
    </div>
  )
}

const VAT_SHARE: Record<VatRate, number> = { '22%': 0.22, '10%': 0.1, '4%': 0.04, 'Es.': 0 }

/** VAT per rate of the lines that count (no alternative families or lines), largest rate first. */
export const vatByRate = (document: QuoteDocument) => {
  const totals = new Map<VatRate, number>()
  for (const family of document.families.filter((f) => !f.isAlternative)) {
    for (const line of family.lines.filter((l) => !l.isAlternative)) {
      totals.set(line.vatRate, (totals.get(line.vatRate) ?? 0) + lineTotal(line) * VAT_SHARE[line.vatRate])
    }
  }
  return [...totals.entries()].filter(([rate]) => VAT_SHARE[rate] > 0).sort((a, b) => VAT_SHARE[b[0]] - VAT_SHARE[a[0]])
}

const PaymentsDialog = ({ rows, onSave, onClose }: { rows: PaymentRow[]; onSave: (rows: PaymentRow[]) => void; onClose: () => void }) => {
  const t = useTranslations('v2.editor')
  const [draft, setDraft] = useState(rows)
  const sum = draft.reduce((total, row) => total + row.pct, 0)
  const set = (id: string, patch: Partial<PaymentRow>) => setDraft((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  return (
    <V2Dialog
      title={t('payments')}
      width={560}
      onClose={onClose}
      footer={
        <>
          <span className="s sp" style={{ color: sum === 100 || draft.length === 0 ? 'var(--fg2)' : 'var(--wa)' }}>
            {t('paymentsSum', { pct: sum })}
          </span>
          <button type="button" className="btn o" onClick={onClose}>
            {t('cancel')}
          </button>
          <button type="button" className="btn p" onClick={() => onSave(draft.filter((row) => row.description.trim() || row.pct))}>
            {t('apply')}
          </button>
        </>
      }
    >
      {draft.map((row) => (
        <div key={row.id} className="row" style={{ gap: 8 }}>
          <input
            className="inp num"
            style={{ width: 76, textAlign: 'right' }}
            inputMode="decimal"
            aria-label={t('paymentPct')}
            value={row.pct}
            onChange={(event) => set(row.id, { pct: Math.min(100, Math.max(0, Number(event.target.value.replace(',', '.')) || 0)) })}
          />
          <span className="m">%</span>
          <input className="inp sp" aria-label={t('paymentDescription')} placeholder={t('paymentPlaceholder')} value={row.description} onChange={(event) => set(row.id, { description: event.target.value })} />
          <button type="button" className="btn g sm i" aria-label={t('deleteRow')} onClick={() => setDraft((current) => current.filter((r) => r.id !== row.id))}>
            <Trash size={15} />
          </button>
        </div>
      ))}
      <button type="button" className="btn g sm" style={{ alignSelf: 'flex-start' }} onClick={() => setDraft((current) => [...current, { id: newLocalId('p'), description: '', pct: Math.max(0, 100 - sum) }])}>
        <Plus size={15} />
        {t('addPayment')}
      </button>
    </V2Dialog>
  )
}

const ActivitiesDialog = ({ rows, onSave, onClose }: { rows: ActivityRow[]; onSave: (rows: ActivityRow[]) => void; onClose: () => void }) => {
  const t = useTranslations('v2.editor')
  const [draft, setDraft] = useState(rows)
  const set = (id: string, patch: Partial<ActivityRow>) => setDraft((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  return (
    <V2Dialog
      title={t('activities')}
      width={640}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn o" onClick={onClose}>
            {t('cancel')}
          </button>
          <button type="button" className="btn p" onClick={() => onSave(draft.filter((row) => row.description.trim()))}>
            {t('apply')}
          </button>
        </>
      }
    >
      {draft.map((row) => (
        <div key={row.id} className="row" style={{ gap: 8 }}>
          <input className="inp sp" aria-label={t('activityDescription')} placeholder={t('activityPlaceholder')} value={row.description} onChange={(event) => set(row.id, { description: event.target.value })} />
          <div className="seg sm">
            {([true, false] as const).map((included) => (
              <button key={String(included)} type="button" className={row.included === included ? 'on' : undefined} style={{ border: 0, font: 'inherit', cursor: 'pointer' }} onClick={() => set(row.id, { included })}>
                {included ? t('included') : t('notIncluded')}
              </button>
            ))}
          </div>
          <label className="row xs m" style={{ gap: 4, whiteSpace: 'nowrap' }}>
            <input type="checkbox" checked={row.enabled} onChange={(event) => set(row.id, { enabled: event.target.checked })} />
            {t('printed')}
          </label>
          <button type="button" className="btn g sm i" aria-label={t('deleteRow')} onClick={() => setDraft((current) => current.filter((r) => r.id !== row.id))}>
            <Trash size={15} />
          </button>
        </div>
      ))}
      <button type="button" className="btn g sm" style={{ alignSelf: 'flex-start' }} onClick={() => setDraft((current) => [...current, { id: newLocalId('a'), description: '', included: true, enabled: true }])}>
        <Plus size={15} />
        {t('addActivity')}
      </button>
    </V2Dialog>
  )
}

/** Closing texts, then payments, activities and the totals card, as the bottom of the design's editor. */
export const V2Closing = ({ document, onChange }: { document: QuoteDocument; onChange: (closing: ClosingBlock[]) => void }) => {
  const t = useTranslations('v2.editor')
  const euro = useEuro()
  const { readOnly } = useQuoteEditor()
  const [editing, setEditing] = useState<'payments' | 'activities' | null>(null)
  const closing = document.closing
  const payments = closing.find((block): block is Extract<ClosingBlock, { type: 'payments' }> => block.type === 'payments')
  const activities = closing.find((block): block is Extract<ClosingBlock, { type: 'activities' }> => block.type === 'activities')
  const texts = closing.filter((block): block is Extract<ClosingBlock, { type: 'text' }> => block.type === 'text')
  const net = quoteTotal(document)
  const vat = vatByRate(document)
  const vatTotal = vat.reduce((sum, [, amount]) => sum + amount, 0)

  const setRows = <T extends 'payments' | 'activities'>(type: T, rows: Extract<ClosingBlock, { type: T }>['rows']) => {
    const exists = closing.some((block) => block.type === type)
    onChange(exists ? closing.map((block) => (block.type === type ? ({ ...block, rows } as ClosingBlock) : block)) : [...closing, { id: newLocalId('c'), type, rows } as ClosingBlock])
    setEditing(null)
  }

  const editButton = (which: 'payments' | 'activities') =>
    readOnly ? null : (
      <button type="button" className="btn g xs i" aria-label={t('edit')} onClick={() => setEditing(which)} style={{ marginLeft: 'auto' }}>
        <Pencil size={14} />
      </button>
    )

  return (
    <>
      {texts.map((block) => (
        <TextModuleCard
          key={block.id}
          label={t('closingText')}
          kind="closing"
          html={block.html}
          onChange={(html) => onChange(closing.map((b) => (b.id === block.id ? { ...block, html } : b)))}
          onDelete={() => onChange(closing.filter((b) => b.id !== block.id))}
        />
      ))}
      <div className="cls">
        <div className="soft" style={{ padding: '16px 18px' }}>
          <div className="row">
            <span className="xs m">{t('payments')}</span>
            {editButton('payments')}
          </div>
          <div style={{ marginTop: 6 }}>
            {payments?.rows.length ? payments.rows.map((row) => `${row.pct}% ${row.description}`.trim()).join(' · ') : <span className="m3">—</span>}
          </div>
        </div>
        <div className="soft" style={{ padding: '16px 18px' }}>
          <div className="row">
            <span className="xs m">{t('activities')}</span>
            {editButton('activities')}
          </div>
          <div className="col" style={{ marginTop: 6, gap: 4 }}>
            {activities?.rows.length ? (
              activities.rows.map((row) => (
                <div key={row.id} className="row" style={{ opacity: row.enabled ? 1 : 0.5 }}>
                  <span className="sp">{row.description}</span>
                  <span className="xs m">{row.included ? t('included') : t('notIncluded')}</span>
                </div>
              ))
            ) : (
              <span className="m3">—</span>
            )}
          </div>
        </div>
        <div className="card r2" style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {document.families.length > 1
            ? document.families
                .filter((family) => !family.isAlternative)
                .map((family) => (
                  <div key={family.id} className="row xs">
                    <span className="sp m ell">{family.name}</span>
                    <span className="num m">{euro(familyTotal(family))}</span>
                  </div>
                ))
            : null}
          <div className="row s">
            <span className="sp m">{t('netTotal')}</span>
            <span className="num">{euro(net)}</span>
          </div>
          {vat.map(([rate, amount]) => (
            <div key={rate} className="row s">
              <span className="sp m">{t('vat', { rate })}</span>
              <span className="num">{euro(amount)}</span>
            </div>
          ))}
          <div className="row" style={{ borderTop: '1px solid var(--l1)', paddingTop: 10, marginTop: 2 }}>
            <span className="sp">{t('total')}</span>
            <span className="num" style={{ fontSize: 20 }}>
              {euro(net + vatTotal)}
            </span>
          </div>
        </div>
      </div>
      {editing === 'payments' ? <PaymentsDialog rows={payments?.rows ?? []} onSave={(rows) => setRows('payments', rows)} onClose={() => setEditing(null)} /> : null}
      {editing === 'activities' ? <ActivitiesDialog rows={activities?.rows ?? []} onSave={(rows) => setRows('activities', rows)} onClose={() => setEditing(null)} /> : null}
    </>
  )
}
