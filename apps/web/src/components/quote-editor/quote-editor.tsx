'use client'

import { DndContext, closestCenter } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import * as Dialog from '@radix-ui/react-dialog'
import * as Tooltip from '@radix-ui/react-tooltip'
import { type CompanyProfileResponse, type SalesQuoteDetailResponse, type TextTemplate } from '@schuco/contracts'
import { AlertTriangle, ArrowLeft, Info, Plus, RotateCcw, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { QuoteChat } from '@/components/quote-chat/quote-chat'
import { Link, useRouter } from '@/i18n/navigation'
import type { ProductFamilySummary } from '@/types/product-family'

import { QuoteEditorProvider } from './context'
import { QuoteClosing } from './quote-closing'
import { QuoteFamilyCard } from './quote-family-card'
import { QuoteFamilyPicker } from './quote-family-picker'
import { QuoteHistoryPanel } from './quote-history-panel'
import { QuoteIntro } from './quote-intro'
import { QuoteSaveDialog } from './quote-save-dialog'
import { QuoteTopBar } from './quote-top-bar'
import { QuoteVariantMatrix } from './quote-variant-matrix'
import { moveItem, reorderOnDrop, useDragSensors, useSortableItem } from './shared'
import { useQuoteEditorModel } from './use-quote-editor-model'

const SortableFamily = (props: Omit<Parameters<typeof QuoteFamilyCard>[0], 'dragHandleProps'>) => {
  const { setNodeRef, style, handleProps } = useSortableItem(props.family.id)
  return (
    <div ref={setNodeRef} style={style}>
      <QuoteFamilyCard {...props} dragHandleProps={handleProps} />
    </div>
  )
}

interface QuoteEditorProps {
  initialDetail: SalesQuoteDetailResponse
  /** The catalog families new ones can be added from (usable today). */
  families: ProductFamilySummary[]
  profile: CompanyProfileResponse | null
  initialTemplates: TextTemplate[]
}

/**
 * The quote builder, everything on one page as in the client's design: the top bar, the
 * introduction, the product families with their lines, and the closing. The whole version is
 * edited here and saved as one document — as a fix of this version or as the next one.
 */
export const QuoteEditor = ({ initialDetail, families, profile, initialTemplates }: QuoteEditorProps) => {
  const t = useTranslations('quoteEditor')
  const router = useRouter()
  const sensors = useDragSensors()
  const {
    user, canEdit, detail, document, setDocument, viewing, setViewing, catalog, notices, setNotices, pickerOpen, setPickerOpen, pickerLoadingId, newFamilyId, saveOpen, setSaveOpen, saving, saveError, setSaveError, historyOpen, setHistoryOpen, matrixOpen, setMatrixOpen, duplicateOpen, setDuplicateOpen, duplicateReference, setDuplicateReference, duplicateError, actionBusy, quote, version, readOnly, shown, dirty, total, replaceable, unreplaceable, blockedReason, switchExpired, setFamilies, addCatalogFamily, addEmptyFamily, duplicateFamily, applyDetail, variantCode, save, setStatus, selectVariant, createAlternative, promoteVariant, branchVariant, toggleFavorite, markFinal, setLabel, openDuplicate, createDuplicate, viewRevision, openPreview, discountRequired, imageChoices, togglePrintImage, contextValue
  } = useQuoteEditorModel({ initialDetail, initialTemplates, quotePath: (id) => `/app/quotes/${id}`, printPath: (id) => `/print/quotes/${id}` })


  return (
    <Tooltip.Provider delayDuration={300}>
      <QuoteEditorProvider value={contextValue}>
        <div className="min-h-[100dvh] bg-slate-50 pb-10 font-sans">
          <QuoteTopBar
            reference={quote.reference}
            header={shown.header}
            total={total}
            printSettings={{ ...shown.printSettings, showDiscount: shown.printSettings.showDiscount || discountRequired }}
            imageChoices={imageChoices}
            onToggleImage={togglePrintImage}
            discountRequired={discountRequired}
            salesContacts={profile?.salesContacts ?? []}
            businessUnits={profile?.businessUnits ?? []}
            currentUserId={user?.id ?? null}
            versions={detail.versions}
            version={version.version}
            alternative={version.alternative}
            label={version.label}
            isFinal={version.isFinal}
            isFavorite={version.isFavorite}
            status={version.status}
            readOnly={readOnly}
            canEdit={canEdit}
            dirty={dirty}
            saving={saving || actionBusy !== null}
            blockedReason={blockedReason}
            onHeaderChange={(header) => setDocument((current) => ({ ...current, header }))}
            onPrintSettingsChange={(printSettings) => setDocument((current) => ({ ...current, printSettings }))}
            onPreview={openPreview}
            onSave={() => {
              setSaveError(null)
              setSaveOpen(true)
            }}
            onOpenHistory={() => setHistoryOpen(true)}
            onSelectVariant={selectVariant}
            onSetStatus={setStatus}
            onNewAlternative={() => void createAlternative()}
            onOpenMatrix={() => setMatrixOpen(true)}
            onDuplicate={openDuplicate}
            onMarkFinal={() => void markFinal()}
            onToggleFavorite={() => void toggleFavorite()}
            onSetLabel={(label) => void setLabel(label)}
          />

          <main className="mx-auto max-w-[1200px] px-4 md:px-6">
            <div className="mt-4 flex flex-col gap-3 pb-20">
              <Link href="/app/quotes" className="inline-flex w-fit items-center gap-1 text-[13px] text-slate-500 hover:text-brand">
                <ArrowLeft className="h-3.5 w-3.5" />
                {t('backToQuotes')}
              </Link>

              {quote.archivedAt ? (
                <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-800">
                  <Info className="h-4 w-4 flex-shrink-0" />
                  {t('archivedNotice')}
                </div>
              ) : null}

              {viewing ? (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-[13px] text-blue-800">
                  <Info className="h-4 w-4 flex-shrink-0" />
                  <span className="flex-1">
                    {t('viewingRevision', { revision: viewing.revision, date: new Date(viewing.savedAt).toLocaleString('it-IT') })}
                  </span>
                  {canEdit ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDocument(viewing.document)
                        setViewing(null)
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-brand px-2.5 py-1 text-[12px] font-medium text-white hover:bg-brand-dark"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {t('restoreRevision')}
                    </button>
                  ) : null}
                  <button type="button" onClick={() => setViewing(null)} className="rounded-md border border-blue-300 px-2.5 py-1 text-[12px] hover:bg-blue-100">
                    {t('backToCurrent')}
                  </button>
                </div>
              ) : null}

              {version.status !== 'draft' && !viewing ? (
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-[13px] text-slate-600">
                  <Info className="h-4 w-4 flex-shrink-0 text-brand" />
                  {t('lockedVersionNotice', { version: variantCode })}
                </div>
              ) : null}

              {unreplaceable.length > 0 && !viewing ? (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
                  <p className="flex items-center gap-2 font-medium">
                    <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                    {t('expiredNoReplacementTitle')}
                  </p>
                  <ul className="mt-1.5 space-y-1 pl-6">
                    {unreplaceable.map((status) => (
                      <li key={status.productFamilyId}>
                        {t('expiredNoReplacement', { name: status.name, version: status.version })}{' '}
                        <Link href={`/app/product-families/${status.productFamilyId}`} className="font-medium underline">
                          {t('uploadNewVersion')}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {replaceable.length > 0 && version.status !== 'draft' && canEdit && !viewing ? (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-800">
                  <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                  <span className="flex-1">{t('expiredReplaceable', { names: replaceable.map((s) => s.name).join(', ') })}</span>
                  <button
                    type="button"
                    onClick={() => void switchExpired()}
                    className="rounded-md bg-amber-600 px-2.5 py-1 text-[12px] font-medium text-white hover:bg-amber-700"
                  >
                    {t('switchToNewer')}
                  </button>
                </div>
              ) : null}

              {notices.length > 0 && !viewing ? (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-800">
                  <Info className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <ul className="flex-1 space-y-0.5">
                    {notices.map((notice, index) => (
                      <li key={index}>{notice}</li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => setNotices([])} className="text-[12px] underline">
                    {t('dismiss')}
                  </button>
                </div>
              ) : null}

              <QuoteIntro modules={shown.intro} onChange={(intro) => setDocument((current) => ({ ...current, intro }))} />

              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(event) => setFamilies((current) => reorderOnDrop(current, event))}>
                <SortableContext items={shown.families.map((family) => family.id)} strategy={verticalListSortingStrategy}>
                  <div className="flex flex-col gap-3">
                    {shown.families.map((family, index) => (
                      <SortableFamily
                        key={family.id}
                        family={family}
                        onChange={(updated) => setFamilies((current) => current.map((f) => (f.id === family.id ? updated : f)))}
                        onDelete={() => setFamilies((current) => current.filter((f) => f.id !== family.id))}
                        onDuplicate={() => duplicateFamily(index)}
                        onMove={(direction) => setFamilies((current) => moveItem(current, index, direction))}
                        canMoveUp={index > 0}
                        canMoveDown={index < shown.families.length - 1}
                        isNew={newFamilyId === family.id}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>

              {readOnly ? null : (
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="flex h-[36px] w-full items-center justify-center rounded-xl bg-brand px-3 text-[15px] font-medium text-white shadow-sm transition-colors hover:bg-brand-dark md:px-4"
                  title={t('addFamilyHint')}
                >
                  <Plus className="mr-2 h-5 w-5" />
                  {t('addFamily')}
                </button>
              )}

              <QuoteClosing
                document={shown}
                onChange={(closing) => setDocument((current) => ({ ...current, closing }))}
                onFamiliesReorder={(families) => setDocument((current) => ({ ...current, families }))}
              />
            </div>
          </main>
        </div>

        <QuoteFamilyPicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          families={families}
          loadingId={pickerLoadingId}
          onPick={(id) => void addCatalogFamily(id)}
          onPickEmpty={addEmptyFamily}
        />
        <QuoteSaveDialog open={saveOpen} onOpenChange={setSaveOpen} version={variantCode} status={version.status} saving={saving} error={saveError} onSave={(mode) => void save(mode)} />
        <Dialog.Root open={matrixOpen} onOpenChange={setMatrixOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-900/40" />
            <Dialog.Content className="fixed left-1/2 top-[8vh] z-50 w-[min(96vw,820px)] -translate-x-1/2 rounded-xl bg-white p-5 shadow-xl">
              <div className="mb-3 flex items-center justify-between">
                <Dialog.Title className="text-[15px] font-semibold text-slate-800">{t('matrix')}</Dialog.Title>
                <Dialog.Close className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label={t('close')}>
                  <X className="h-4 w-4" />
                </Dialog.Close>
              </div>
              <Dialog.Description className="mb-3 text-[13px] text-slate-500">{t('matrixHint')}</Dialog.Description>
              <QuoteVariantMatrix
                variants={detail.versions}
                active={{ version: version.version, alternative: version.alternative }}
                canEdit={canEdit && !readOnly}
                busyId={actionBusy}
                onOpen={(variant) => {
                  setMatrixOpen(false)
                  selectVariant(variant.version, variant.alternative)
                }}
                onPromote={(variant) => void promoteVariant(variant)}
                onBranch={(variant) => void branchVariant(variant)}
                onToggleFavorite={(variant) => void toggleFavorite(variant)}
              />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        {duplicateOpen ? (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-6" onClick={() => actionBusy === null && setDuplicateOpen(false)}>
            <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
              <p className="text-sm font-semibold text-slate-900">{t('duplicateTitle', { code: variantCode })}</p>
              <p className="mt-1 text-sm text-slate-500">{t('duplicateHint')}</p>
              <label className="mt-3 block text-[13px] text-slate-600">
                {t('fieldReference')}
                <input
                  value={duplicateReference}
                  onChange={(event) => setDuplicateReference(event.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-brand"
                />
              </label>
              {duplicateError ? <p className="mt-2 text-xs text-red-600">{duplicateError}</p> : null}
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" className="rounded-md border border-slate-200 px-3 py-1.5 text-sm" disabled={actionBusy !== null} onClick={() => setDuplicateOpen(false)}>
                  {t('cancel')}
                </button>
                <button type="button" className="rounded-md bg-brand px-3 py-1.5 text-sm text-white disabled:opacity-50" disabled={actionBusy !== null} onClick={() => void createDuplicate()}>
                  {t('duplicate')}
                </button>
              </div>
            </div>
          </div>
        ) : null}
        <QuoteHistoryPanel
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          quoteId={quote.id}
          versionId={version.id}
          revision={version.revision}
          onView={(revision) => void viewRevision(revision)}
        />
        <QuoteChat
          quoteId={quote.id}
          document={document}
          baseRevision={version.revision}
          onQuote={async (id) => {
            if (id !== quote.id) {
              router.push(`/app/quotes/${id}`)
              return
            }
            const response = await fetch(`/api/sales-quotes/${id}`)
            if (!response.ok) return
            applyDetail((await response.json()) as SalesQuoteDetailResponse)
          }}
        />
      </QuoteEditorProvider>
    </Tooltip.Provider>
  )
}
