'use client'

import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { type CompanyProfileResponse, type SalesQuoteDetailResponse, type TextTemplate } from '@schuco/contracts'
import Link from 'next/link'
import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'

import { QuoteEditorProvider } from '@/components/quote-editor/context'
import { moveItem, newLocalId, reorderOnDrop, useDragSensors, useSortableItem } from '@/components/quote-editor/shared'
import { useQuoteEditorModel } from '@/components/quote-editor/use-quote-editor-model'
import type { ProductFamilySummary } from '@/types/product-family'

import { ChevronDown, Eye, History, Info, Layers, More, Pencil, Plus, Star, Text, Warning } from '../icons'
import { StatusBadge } from '../status-badge'
import { useDismiss } from '../use-dismiss'
import { useV2Crumbs } from '../v2-shell'
import { V2Closing, TextModuleCard } from './v2-closing'
import { V2Portal } from '../portal'
import { V2PreviewViewer } from './v2-preview-viewer'
import { AddFamilyDialog, HeaderDialog, SaveDialog, StatusMenu, VariantsDialog } from './v2-dialogs'
import { V2FamilyCard } from './v2-family-card'
import { V2HistoryPanel } from './v2-history'

const SortableFamily = (props: Omit<Parameters<typeof V2FamilyCard>[0], 'dragHandleProps'>) => {
  const { setNodeRef, style, handleProps } = useSortableItem(props.family.id)
  return (
    <div ref={setNodeRef} style={style}>
      <V2FamilyCard {...props} dragHandleProps={handleProps} />
    </div>
  )
}

interface V2QuoteEditorProps {
  initialDetail: SalesQuoteDetailResponse
  /** The catalog families new ones can be added from (usable today). */
  families: ProductFamilySummary[]
  profile: CompanyProfileResponse | null
  initialTemplates: TextTemplate[]
}

/** The quote editor in the client's design: the same document and saving as the current editor, new layout. */
export const V2QuoteEditor = ({ initialDetail, families, profile, initialTemplates }: V2QuoteEditorProps) => {
  const t = useTranslations('v2.editor')
  const format = useFormatter()
  const sensors = useDragSensors()
  const [previewSrc, setPreviewSrc] = useState<string | null>(null)
  const model = useQuoteEditorModel({ initialDetail, initialTemplates, quotePath: (id) => `/v2/quotes/${id}`, printPath: (id) => `/v2/print/quotes/${id}`, onPreview: setPreviewSrc })
  const { quote, version, detail, shown, readOnly, canEdit, dirty, viewing, actionBusy } = model
  const [statusOpen, setStatusOpen] = useState(false)
  const [headerOpen, setHeaderOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const statusRef = useDismiss(statusOpen, () => setStatusOpen(false))
  const moreRef = useDismiss(moreOpen, () => setMoreOpen(false))
  const code = model.variantCode
  useV2Crumbs([{ label: t('quotes'), href: '/v2/quotes' }, { label: quote.reference }])

  const contact = profile?.salesContacts.find((c) => c.id === shown.printSettings.salesContactUserId)
  const meta = [
    quote.reference,
    [shown.header.customerAddress, shown.header.customerCity].filter(Boolean).join(', '),
    shown.header.projectLocation,
    format.dateTime(new Date(`${shown.header.quoteDate}T00:00:00`), { day: '2-digit', month: '2-digit', year: 'numeric' }),
    contact ? t('contact', { name: contact.name ?? contact.email }) : null,
  ].filter(Boolean)

  const addIntroModule = () => model.setDocument((current) => ({ ...current, intro: [...current.intro, { id: newLocalId('t'), html: '' }] }))
  const addClosingText = () =>
    model.setDocument((current) => ({ ...current, closing: [{ id: newLocalId('c'), type: 'text', html: '' }, ...current.closing] }))

  return (
    <QuoteEditorProvider value={model.contextValue}>
      {viewing ? (
        <div className="banner">
          <Info size={17} />
          {t('viewingRevision', { code, date: format.dateTime(new Date(viewing.savedAt), { dateStyle: 'medium', timeStyle: 'short' }) })}
          {canEdit ? (
            <button
              type="button"
              className="chtog"
              style={{ color: 'var(--ac)', textDecoration: 'underline', textUnderlineOffset: 3 }}
              onClick={() => {
                model.setDocument(viewing.document)
                model.setViewing(null)
              }}
            >
              {t('restoreRevision')}
            </button>
          ) : null}
          <button type="button" className="chtog" style={{ textDecoration: 'underline', textUnderlineOffset: 3 }} onClick={() => model.setViewing(null)}>
            {t('backToCurrent')}
          </button>
        </div>
      ) : null}
      <div className="page" style={model.historyOpen ? { paddingRight: 420 } : undefined}>
        <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
          <div className="col sp" style={{ minWidth: 0 }}>
            <div className="row" style={{ gap: 10 }}>
              <h1 className="h1 ell" style={{ fontSize: 30 }}>
                {shown.header.customerName}
              </h1>
              <div ref={statusRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={statusOpen}
                  disabled={!canEdit || viewing !== null}
                  onClick={() => setStatusOpen((v) => !v)}
                  style={{ border: 0, padding: 0, background: 'none', cursor: canEdit ? 'pointer' : 'default', display: 'inline-flex', alignItems: 'center' }}
                >
                  <StatusBadge status={version.status} style={{ height: 28, padding: '0 8px 0 10px' }} trailing={canEdit && !viewing ? <ChevronDown size={13} /> : null} />
                </button>
                {statusOpen ? (
                  <StatusMenu
                    code={code}
                    status={version.status}
                    disabledReason={dirty ? t('saveBeforeStatus') : null}
                    onPick={(status) => void model.setStatus(status)}
                    onClose={() => setStatusOpen(false)}
                  />
                ) : null}
              </div>
            </div>
            <button
              type="button"
              className="row s m"
              onClick={() => setHeaderOpen(true)}
              style={{ gap: 8, marginTop: 6, border: 0, background: 'none', padding: 0, color: 'var(--fg2)', cursor: 'pointer', font: 'inherit', flexWrap: 'wrap', textAlign: 'left' }}
            >
              {meta.map((part, index) => (
                <span key={index} className={index === 0 ? 'num' : undefined}>
                  {index > 0 ? '· ' : ''}
                  {part}
                </span>
              ))}
              <Pencil size={13} />
            </button>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="fb" style={{ height: 36, borderRadius: 10 }} onClick={() => model.setMatrixOpen(true)}>
              <Layers size={15} />
              <span className="num">{code}</span>
              {version.label ? <span className="m">{version.label}</span> : null}
              <ChevronDown size={14} />
            </button>
            <button type="button" className={`btn g i${model.historyOpen ? ' on' : ''}`} aria-label={t('history')} aria-pressed={model.historyOpen} onClick={() => model.setHistoryOpen(!model.historyOpen)}>
              <History size={17} />
            </button>
            <button type="button" className="btn o" onClick={model.openPreview}>
              <Eye size={16} />
              {t('preview')}
            </button>
            {readOnly ? null : (
              <button
                type="button"
                className="btn p"
                disabled={model.saving || actionBusy !== null || model.blockedReason !== null}
                title={model.blockedReason ?? undefined}
                onClick={() => {
                  model.setSaveError(null)
                  model.setSaveOpen(true)
                }}
              >
                {t('save')}
              </button>
            )}
            {canEdit ? (
              <div ref={moreRef} style={{ position: 'relative' }}>
                <button type="button" className="btn g i" aria-label={t('more')} aria-haspopup="menu" aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)}>
                  <More size={17} />
                </button>
                {moreOpen ? (
                  <div className="menu" role="menu" style={{ position: 'absolute', right: 0, top: 44, zIndex: 30, width: 260 }}>
                    <button
                      type="button"
                      role="menuitem"
                      className="mi"
                      disabled={version.isFinal || actionBusy !== null}
                      style={{ width: '100%', border: 0, background: 'none' }}
                      onClick={() => {
                        setMoreOpen(false)
                        void model.markFinal()
                      }}
                    >
                      <Layers size={16} />
                      {version.isFinal ? t('isFinal', { code }) : t('markFinal', { code })}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="mi"
                      style={{ width: '100%', border: 0, background: 'none' }}
                      onClick={() => {
                        setMoreOpen(false)
                        void model.toggleFavorite()
                      }}
                    >
                      <Star size={16} />
                      {version.isFavorite ? t('unfavorite') : t('favorite')}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {quote.archivedAt ? (
          <div className="al inf">
            <Info size={17} />
            <div className="t">{t('archivedNotice')}</div>
          </div>
        ) : null}
        {version.status !== 'draft' && !viewing ? (
          <div className="al inf">
            <Info size={17} />
            <div className="t">{t('lockedNotice', { code })}</div>
          </div>
        ) : null}
        {model.unreplaceable.length > 0 && !viewing ? (
          <div className="al er">
            <Warning size={17} />
            <div className="t">
              <b>{t('expiredTitle')}</b>
              {model.unreplaceable.map((status) => (
                <span key={status.productFamilyId}>
                  {t('expiredNoReplacement', { name: status.name, version: status.version })}{' '}
                  <Link href={`/v2/product-families/${status.productFamilyId}`} style={{ textDecoration: 'underline' }}>
                    {t('uploadNewVersion')}
                  </Link>
                </span>
              ))}
            </div>
          </div>
        ) : null}
        {model.replaceable.length > 0 && version.status !== 'draft' && canEdit && !viewing ? (
          <div className="al wa">
            <Warning size={17} />
            <div className="t">{t('expiredReplaceable', { names: model.replaceable.map((s) => s.name).join(', ') })}</div>
            <button type="button" className="btn o sm" onClick={() => void model.switchExpired()}>
              {t('switchToNewer')}
            </button>
          </div>
        ) : null}
        {model.notices.length > 0 && !viewing ? (
          <div className="al wa">
            <Info size={17} />
            <div className="t">
              {model.notices.map((notice, index) => (
                <span key={index}>{notice}</span>
              ))}
            </div>
            <button type="button" className="btn g sm" onClick={() => model.setNotices([])}>
              {t('dismiss')}
            </button>
          </div>
        ) : null}

        {shown.intro.map((module) => (
          <TextModuleCard
            key={module.id}
            label={t('introduction')}
            kind="opening"
            html={module.html}
            onChange={(html) => model.setDocument((current) => ({ ...current, intro: current.intro.map((m) => (m.id === module.id ? { ...m, html } : m)) }))}
            onDelete={shown.intro.length > 1 ? () => model.setDocument((current) => ({ ...current, intro: current.intro.filter((m) => m.id !== module.id) })) : undefined}
          />
        ))}
        {shown.intro.length === 0 && !readOnly ? (
          <button type="button" className="btn g" style={{ alignSelf: 'flex-start' }} onClick={addIntroModule}>
            <Text size={16} />
            {t('addIntroduction')}
          </button>
        ) : null}

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(event) => model.setFamilies((current) => reorderOnDrop(current, event))}>
          <SortableContext items={shown.families.map((family) => family.id)} strategy={verticalListSortingStrategy}>
            {shown.families.map((family, index) => (
              <SortableFamily
                key={family.id}
                family={family}
                onChange={(updated) => model.setFamilies((current) => current.map((f) => (f.id === family.id ? updated : f)))}
                onDelete={() => model.setFamilies((current) => current.filter((f) => f.id !== family.id))}
                onDuplicate={() => model.duplicateFamily(index)}
                onMove={(direction) => model.setFamilies((current) => moveItem(current, index, direction))}
                canMoveUp={index > 0}
                canMoveDown={index < shown.families.length - 1}
              />
            ))}
          </SortableContext>
        </DndContext>
        {shown.families.length === 0 ? (
          <div className="soft s m" style={{ padding: '28px 18px', textAlign: 'center' }}>
            {t('noFamilies')}
          </div>
        ) : null}

        {readOnly ? null : (
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn o" onClick={() => model.setPickerOpen(true)}>
              <Plus size={16} />
              {t('addFamily')}
            </button>
            <button type="button" className="btn g" onClick={addClosingText}>
              <Text size={16} />
              {t('addTextModule')}
            </button>
          </div>
        )}

        <V2Closing document={shown} onChange={(closing) => model.setDocument((current) => ({ ...current, closing }))} />
      </div>

      {model.historyOpen ? (
        <V2HistoryPanel
          code={code}
          quoteId={quote.id}
          versionId={version.id}
          revision={version.revision}
          viewing={viewing?.revision ?? null}
          onView={(revision) => void model.viewRevision(revision)}
          onClose={() => model.setHistoryOpen(false)}
        />
      ) : null}
      {headerOpen ? (
        <HeaderDialog
          reference={quote.reference}
          onSaveReference={model.setReference}
          header={shown.header}
          printSettings={shown.printSettings}
          salesContacts={profile?.salesContacts ?? []}
          businessUnits={profile?.businessUnits ?? []}
          readOnly={readOnly}
          onClose={() => setHeaderOpen(false)}
          onSave={(header, printSettings) => {
            model.setDocument((current) => ({ ...current, header, printSettings }))
            setHeaderOpen(false)
          }}
        />
      ) : null}
      {model.pickerOpen ? (
        <AddFamilyDialog
          families={families}
          loadingId={model.pickerLoadingId}
          onPick={(id) => void model.addCatalogFamily(id)}
          onPickEmpty={model.addEmptyFamily}
          onClose={() => model.setPickerOpen(false)}
        />
      ) : null}
      {model.saveOpen ? (
        <SaveDialog
          variants={detail.versions}
          version={version.version}
          alternative={version.alternative}
          status={version.status}
          saving={model.saving}
          error={model.saveError}
          onSave={(mode, status) => void model.save(mode, status)}
          onClose={() => model.setSaveOpen(false)}
        />
      ) : null}
      {model.matrixOpen ? (
        <VariantsDialog
          variants={detail.versions}
          version={version.version}
          alternative={version.alternative}
          busyId={actionBusy}
          canEdit={canEdit && !readOnly}
          onOpen={(variant) => {
            model.setMatrixOpen(false)
            model.selectVariant(variant.version, variant.alternative)
          }}
          onPromote={(variant) => void model.promoteVariant(variant)}
          onBranch={(variant) => void model.branchVariant(variant)}
          onToggleFavorite={(variant) => void model.toggleFavorite(variant)}
          onNewAlternative={() => {
            model.setMatrixOpen(false)
            void model.createAlternative()
          }}
          onClose={() => model.setMatrixOpen(false)}
        />
      ) : null}
      {previewSrc ? (
        <V2Portal>
          <V2PreviewViewer src={previewSrc} title={`${quote.reference} · V${version.version}A${version.alternative}`} onClose={() => {
              setPreviewSrc(null)
              void model.reloadAfterPreview()
            }} />
        </V2Portal>
      ) : null}
    </QuoteEditorProvider>
  )
}
