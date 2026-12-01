'use client'

import { quoteVariantCode, type QuoteSummary, type QuoteVariantRef } from '@schuco/contracts'
import { ChevronRight, ExternalLink, Star } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Fragment, useState, type MouseEvent } from 'react'

import { QuoteVariantMatrix } from '@/components/quote-editor/quote-variant-matrix'
import { QuickLookButton, QuoteQuickLook } from '@/components/quick-look-dialog'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/hooks/use-auth'
import { Link, useRouter } from '@/i18n/navigation'
import { EUR } from '@/lib/format'
import { showToast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const statusVariant = (status: QuoteSummary['status']): 'success' | 'muted' | 'warning' => {
  if (status === 'accepted') return 'success'
  if (status === 'invoiced') return 'warning'
  return 'muted'
}

const hrefFor = (quoteId: string, variant?: { version: number; alternative: number }) =>
  variant ? `/app/quotes/${quoteId}?version=${variant.version}&alternative=${variant.alternative}` : `/app/quotes/${quoteId}`

/**
 * Quotes list. One row per quote, with the latest version's codes as tags.
 * The row opens onto stats. Make variants holds the grid and the duplicate actions.
 */
export const QuotesTable = ({ quotes }: { quotes: QuoteSummary[] }) => {
  const t = useTranslations('quotes')
  const ts = useTranslations('quotes.statusValue')
  const router = useRouter()
  const { can, hasRole } = useAuth()
  const canEdit = can('quote.edit')
  const canArchive = hasRole('company-admin', 'super-admin')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<QuoteSummary | null>(null)
  const [duplicate, setDuplicate] = useState<{ quote: QuoteSummary; variant: QuoteVariantRef } | null>(null)
  const [duplicateReference, setDuplicateReference] = useState('')
  const [duplicateError, setDuplicateError] = useState<string | null>(null)

  const toggle = (id: string) => setExpandedId((current) => (current === id ? null : id))
  const onRowClick = (id: string, event: MouseEvent<HTMLTableRowElement>) => {
    const target = event.target
    if (!(target instanceof Element) || target.closest('a, button, input, select, textarea, label')) return
    toggle(id)
  }

  const toggleFavorite = async (quoteId: string, variant: QuoteVariantRef) => {
    setBusyId(variant.id)
    try {
      const response = await fetch(`/api/sales-quotes/${quoteId}/versions/${variant.id}/favorite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ favorite: !variant.isFavorite }),
      })
      if (!response.ok) {
        showToast(t('favoriteFailed'), 'error')
        return
      }
      router.refresh()
    } catch {
      showToast(t('favoriteFailed'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const promote = async (quoteId: string, variant: QuoteVariantRef) => {
    setBusyId(variant.id)
    try {
      const response = await fetch(`/api/sales-quotes/${quoteId}/versions/${variant.id}/promote`, { method: 'POST' })
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null
        showToast(body?.error ?? t('promoteFailed'), 'error')
        return
      }
      router.refresh()
    } catch {
      showToast(t('promoteFailed'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const branch = async (quoteId: string, variant: QuoteVariantRef) => {
    setBusyId(variant.id)
    try {
      const response = await fetch(`/api/sales-quotes/${quoteId}/versions/${variant.id}/branch`, { method: 'POST' })
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null
        showToast(body?.error ?? t('promoteFailed'), 'error')
        return
      }
      router.refresh()
    } catch {
      showToast(t('promoteFailed'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const archive = async () => {
    if (!archiveTarget) return
    const archived = !archiveTarget.archivedAt
    setBusyId(archiveTarget.id)
    try {
      const response = await fetch(`/api/sales-quotes/${archiveTarget.id}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived }),
      })
      if (!response.ok) {
        showToast(t('archiveFailed'), 'error')
        return
      }
      setArchiveTarget(null)
      router.refresh()
    } catch {
      showToast(t('archiveFailed'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const createDuplicate = async () => {
    if (!duplicate) return
    const reference = duplicateReference.trim()
    if (!reference) {
      setDuplicateError(t('duplicateRequired'))
      return
    }
    setBusyId(duplicate.variant.id)
    setDuplicateError(null)
    try {
      const response = await fetch(`/api/sales-quotes/${duplicate.quote.id}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ versionId: duplicate.variant.id, reference }),
      })
      const body = (await response.json().catch(() => null)) as { quote?: { id: string }; error?: string } | null
      if (!response.ok || !body?.quote) {
        setDuplicateError(body?.error ?? t('duplicateFailed'))
        return
      }
      setDuplicate(null)
      router.push(`/app/quotes/${body.quote.id}`)
    } catch {
      setDuplicateError(t('duplicateFailed'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <table className="w-full min-w-[880px] text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-left text-slate-500">
            <th className="w-24 px-4 py-3" />
            <th className="px-4 py-3 font-medium">{t('reference')}</th>
            <th className="px-4 py-3 font-medium">{t('customer')}</th>
            <th className="px-4 py-3 font-medium">{t('project')}</th>
            <th className="px-4 py-3 font-medium">{t('status')}</th>
            <th className="px-4 py-3 font-medium">{t('total')}</th>
            <th className="px-4 py-3 font-medium">{t('created')}</th>
          </tr>
        </thead>
        <tbody>
          {quotes.map((quote) => {
            const open = expandedId === quote.id
            const latest = quote.variants.filter((variant) => variant.version === quote.latestVersion)
            const tags = latest.length > 0 ? latest : quote.variants.slice(-1)
            return (
              <Fragment key={quote.id}>
                <tr
                  className={cn('cursor-pointer border-b border-slate-50 hover:bg-slate-50/80', open && 'border-b-0 bg-slate-50/80')}
                  onClick={(event) => onRowClick(quote.id, event)}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-label={t(open ? 'collapse' : 'expand', { name: quote.reference })}
                        className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                        onClick={(event) => {
                          event.stopPropagation()
                          toggle(quote.id)
                        }}
                      >
                        <ChevronRight className={cn('h-4 w-4 transition-transform', open && 'rotate-90')} />
                      </button>
                      <Link
                        href={hrefFor(quote.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={t('openInNewTab', { name: quote.reference })}
                        title={t('openInNewTab', { name: quote.reference })}
                        className="rounded p-1 text-slate-400 hover:bg-white hover:text-brand"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                      <QuickLookButton label={t('quickLook')}>
                        {(close) => <QuoteQuickLook quoteId={quote.id} onClose={close} />}
                      </QuickLookButton>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={hrefFor(quote.id)} className="hover:text-brand">{quote.reference}</Link>
                      {tags.map((variant) => {
                        const code = quoteVariantCode(variant.version, variant.alternative)
                        return (
                          <Badge key={variant.id} variant="muted" title={variant.label ?? undefined} className="gap-1">
                            {variant.isFinal ? <Star className="h-3 w-3 fill-amber-400 text-amber-500" /> : null}
                            {canEdit || variant.isFavorite ? (
                              <button
                                type="button"
                                aria-pressed={variant.isFavorite}
                                aria-label={t(variant.isFavorite ? 'unfavorite' : 'favorite', { code })}
                                disabled={!canEdit || busyId !== null}
                                onClick={(event) => {
                                  event.stopPropagation()
                                  void toggleFavorite(quote.id, variant)
                                }}
                                className="rounded p-0.5 hover:bg-white disabled:cursor-default"
                              >
                                <Star className={cn('h-3 w-3', variant.isFavorite ? 'fill-sky-500 text-sky-500' : 'text-slate-300')} />
                              </button>
                            ) : null}
                            {code}
                          </Badge>
                        )
                      })}
                      {quote.archivedAt ? <Badge variant="warning">{t('archivedBadge')}</Badge> : null}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{quote.customerName}</td>
                  <td className="px-4 py-3 text-slate-500">{quote.projectLocation ?? '—'}</td>
                  <td className="px-4 py-3">
                    <Badge variant={statusVariant(quote.status)}>{ts(quote.status)}</Badge>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{EUR.format(Number(quote.totalPrice))}</td>
                  <td className="px-4 py-3 text-slate-500">{new Date(quote.createdAt).toLocaleDateString('it-IT')}</td>
                </tr>
                {open ? (
                  <tr className="border-b border-slate-100 bg-slate-50/80">
                    <td colSpan={7} className="px-6 py-4">
                      <ExpandedQuote
                        quote={quote}
                        canEdit={canEdit}
                        canArchive={canArchive}
                        busyId={busyId}
                        onOpen={(variant) => router.push(hrefFor(quote.id, variant))}
                        onPromote={(variant) => void promote(quote.id, variant)}
                        onBranch={(variant) => void branch(quote.id, variant)}
                        onToggleFavorite={(variant) => void toggleFavorite(quote.id, variant)}
                        onDuplicate={(variant) => {
                          setDuplicate({ quote, variant })
                          setDuplicateReference(`${quote.reference} copy`)
                          setDuplicateError(null)
                        }}
                        onArchive={() => setArchiveTarget(quote)}
                      />
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            )
          })}
        </tbody>
      </table>

      <ConfirmDialog
        open={archiveTarget !== null}
        title={archiveTarget?.archivedAt ? t('restoreConfirmTitle') : t('archiveConfirmTitle')}
        description={archiveTarget?.archivedAt ? t('restoreConfirmDescription', { name: archiveTarget.reference }) : t('archiveConfirmDescription', { name: archiveTarget?.reference ?? '' })}
        confirmLabel={archiveTarget?.archivedAt ? t('restore') : t('archive')}
        cancelLabel={t('cancel')}
        busy={busyId !== null}
        onConfirm={() => void archive()}
        onCancel={() => setArchiveTarget(null)}
      />

      {duplicate ? (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-6" onClick={() => busyId === null && setDuplicate(null)}>
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <p className="text-sm font-semibold text-slate-900">{t('duplicateTitle', { code: quoteVariantCode(duplicate.variant.version, duplicate.variant.alternative) })}</p>
            <p className="mt-1 text-sm text-slate-500">{t('duplicateHint')}</p>
            <div className="mt-3 space-y-1">
              <Label htmlFor="quote-duplicate-reference">{t('fieldReference')}</Label>
              <Input id="quote-duplicate-reference" value={duplicateReference} onChange={(event) => setDuplicateReference(event.target.value)} />
            </div>
            {duplicateError ? <p className="mt-2 text-xs text-red-600">{duplicateError}</p> : null}
            <div className="mt-4 flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={busyId !== null} onClick={() => setDuplicate(null)}>{t('cancel')}</Button>
              <Button type="button" disabled={busyId !== null} onClick={() => void createDuplicate()}>{t('duplicate')}</Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}

/** Counts, the final offer, and every variant. The grid sits one disclosure further in. */
const ExpandedQuote = ({
  quote,
  canEdit,
  canArchive,
  busyId,
  onOpen,
  onPromote,
  onBranch,
  onToggleFavorite,
  onDuplicate,
  onArchive,
}: {
  quote: QuoteSummary
  canEdit: boolean
  canArchive: boolean
  busyId: string | null
  onOpen: (variant: QuoteVariantRef) => void
  onPromote: (variant: QuoteVariantRef) => void
  onBranch: (variant: QuoteVariantRef) => void
  onToggleFavorite: (variant: QuoteVariantRef) => void
  onDuplicate: (variant: QuoteVariantRef) => void
  onArchive: () => void
}) => {
  const t = useTranslations('quotes')
  const ts = useTranslations('quotes.statusValue')
  const [variantsOpen, setVariantsOpen] = useState(false)
  const ordered = [...quote.variants].sort((a, b) => a.version - b.version || a.alternative - b.alternative)
  const latestCount = ordered.filter((variant) => variant.version === quote.latestVersion).length
  const finalVariant = ordered.find((variant) => variant.isFinal)
  const favorites = ordered.filter((variant) => variant.isFavorite)
  const when = (value: string) => new Date(value).toLocaleDateString('it-IT')

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        <Stat label={t('statVariants')} value={String(ordered.length)} />
        <Stat label={t('statHighestVersion')} value={`V${quote.latestVersion}`} />
        <Stat label={t('statLatestAlternatives')} value={String(latestCount)} />
        <Stat
          label={t('statFinal')}
          value={
            finalVariant
              ? `${quoteVariantCode(finalVariant.version, finalVariant.alternative)} · ${ts(finalVariant.status)} · ${EUR.format(Number(finalVariant.totalPrice))}`
              : t('statNoFinal')
          }
        />
        {favorites.length > 0 ? (
          <Stat
            label={t('statFavorites')}
            value={favorites.map((variant) => quoteVariantCode(variant.version, variant.alternative)).join(', ')}
          />
        ) : null}
      </dl>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white">
        {ordered.map((variant) => {
          const code = quoteVariantCode(variant.version, variant.alternative)
          return (
            <li key={variant.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2 text-sm">
              <span className="font-medium text-slate-800">
                {code}
                {variant.label ? <span className="font-normal text-slate-500"> · {variant.label}</span> : null}
                {variant.isFinal ? <Star className="ml-1 inline h-3 w-3 fill-amber-400 text-amber-500" /> : null}
              </span>
              <span className="text-slate-500">{ts(variant.status)}</span>
              <span className="font-mono text-slate-700">{EUR.format(Number(variant.totalPrice))}</span>
              <span className="text-slate-400">{when(variant.updatedAt)}</span>
            </li>
          )
        })}
      </ul>
      {canArchive ? (
        <Button type="button" variant="outline" className="h-8 text-xs" onClick={onArchive}>
          {quote.archivedAt ? t('restore') : t('archive')}
        </Button>
      ) : null}
      <div>
        <button
          type="button"
          aria-expanded={variantsOpen}
          className="inline-flex items-center gap-1 text-sm font-medium text-slate-700"
          onClick={() => setVariantsOpen((open) => !open)}
        >
          <ChevronRight className={cn('h-4 w-4 transition-transform', variantsOpen && 'rotate-90')} />
          {t('makeVariants')}
        </button>
        {variantsOpen ? (
          <div className="mt-3">
            <QuoteVariantMatrix
              variants={quote.variants}
              canEdit={canEdit}
              busyId={busyId}
              onOpen={onOpen}
              onPromote={onPromote}
              onBranch={onBranch}
              onToggleFavorite={onToggleFavorite}
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {ordered.map((variant) => (
                <Button
                  key={variant.id}
                  type="button"
                  variant="outline"
                  className="h-8 text-xs"
                  disabled={!canEdit}
                  onClick={() => onDuplicate(variant)}
                >
                  {t('duplicate')} {quoteVariantCode(variant.version, variant.alternative)}
                </Button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</dt>
    <dd className="mt-0.5 text-sm text-slate-800">{value}</dd>
  </div>
)
