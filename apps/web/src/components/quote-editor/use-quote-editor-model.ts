'use client'

import {
  quoteTotal,
  quoteVariantCode,
  type PricedLine,
  type QuoteDocument,
  type QuoteFamily,
  type QuoteLine,
  type QuoteRevisionDetail,
  type QuoteStatus,
  type QuoteVariantRef,
  type SalesQuoteDetailResponse,
  type TextKind,
  type TextTemplate,
} from '@schuco/contracts'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { type PrintImageChoice } from '@/components/quote-print/quote-image-choices'
import { useAuth } from '@/hooks/use-auth'
import { useRouter } from '@/i18n/navigation'
import { showToast } from '@/lib/toast'
import type { ProductFamilyDetail } from '@/types/product-family'

import { catalogPricingKey, emptyFamily, familyFromCatalog, priceLineRequest, switchFamilyVersion } from './catalog'
import { type LineBreakdowns, type LinePriceErrors } from './context'
import { previewStorageKey } from './preview-storage'
import { newLocalId } from './shared'

const PRICE_LINES_BATCH = 500

export const errorMessage = async (response: Response, fallback: string): Promise<string> => {
  const body = (await response.json().catch(() => null)) as { error?: string } | null
  return body?.error ?? fallback
}

const loadFamilyDetail = async (familyId: string): Promise<ProductFamilyDetail | null> => {
  const response = await fetch(`/api/product-families/${familyId}`)
  return response.ok ? ((await response.json()) as ProductFamilyDetail) : null
}

interface QuoteEditorModelOptions {
  initialDetail: SalesQuoteDetailResponse
  initialTemplates: TextTemplate[]
  /** Where a quote opens (a duplicate goes there): the current editor or the v2 one. */
  quotePath: (quoteId: string) => string
  /** Where the print preview opens: the current app's or the design's. */
  printPath: (quoteId: string) => string
  /** Shows the preview inside the page (given its URL) instead of opening it in a new tab. */
  onPreview?: (url: string) => void
}

/**
 * Everything the quote builder does, without its markup: the edited document, live catalog prices,
 * expired families, saving, statuses, variants and history. Shared by the current editor and the v2 design.
 */
export const useQuoteEditorModel = ({ initialDetail, initialTemplates, quotePath, printPath, onPreview }: QuoteEditorModelOptions) => {
  const t = useTranslations('quoteEditor')
  const router = useRouter()
  const { user, can } = useAuth()
  const canEdit = can('quote.edit')
  const [detail, setDetail] = useState(initialDetail)
  const [document, setDocument] = useState<QuoteDocument>(initialDetail.version.document)
  const [baseline, setBaseline] = useState(() => JSON.stringify(initialDetail.version.document))
  const [viewing, setViewing] = useState<QuoteRevisionDetail | null>(null)
  const [catalog, setCatalog] = useState<Record<string, ProductFamilyDetail>>({})
  const [priceErrors, setPriceErrors] = useState<LinePriceErrors>({})
  const [breakdowns, setBreakdowns] = useState<LineBreakdowns>({})
  const [pricing, setPricing] = useState<Set<string>>(new Set())
  const [templates, setTemplates] = useState(initialTemplates)
  const [notices, setNotices] = useState<string[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerLoadingId, setPickerLoadingId] = useState<string | null>(null)
  const [newFamilyId, setNewFamilyId] = useState<string | null>(null)
  const [saveOpen, setSaveOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [matrixOpen, setMatrixOpen] = useState(false)
  const [duplicateOpen, setDuplicateOpen] = useState(false)
  const [duplicateReference, setDuplicateReference] = useState('')
  const [duplicateError, setDuplicateError] = useState<string | null>(null)
  const [actionBusy, setActionBusy] = useState<string | null>(null)

  const { quote, version, familyStatus } = detail
  const readOnly = !canEdit || viewing !== null
  const shown = viewing?.document ?? document
  const dirty = JSON.stringify(document) !== baseline
  const total = quoteTotal(shown)

  // ── Catalog families ──────────────────────────────────────────────────────
  const requested = useRef(new Set<string>())
  const ensureCatalog = useCallback(async (ids: string[]): Promise<Record<string, ProductFamilyDetail>> => {
    const missing = ids.filter((id) => !requested.current.has(id))
    missing.forEach((id) => requested.current.add(id))
    const loaded = await Promise.all(missing.map(async (id) => [id, await loadFamilyDetail(id)] as const))
    const found = Object.fromEntries(loaded.filter((entry): entry is readonly [string, ProductFamilyDetail] => entry[1] !== null))
    if (Object.keys(found).length > 0) setCatalog((current) => ({ ...current, ...found }))
    return found
  }, [])

  useEffect(() => {
    void ensureCatalog(shown.families.map((family) => family.productFamilyId).filter((id): id is string => id !== null))
  }, [shown.families, ensureCatalog])

  // ── Expired families → their newer version ────────────────────────────────
  const blockedFamilies = familyStatus.filter(
    (status) => status.status !== 'current' && document.families.some((family) => family.productFamilyId === status.productFamilyId),
  )
  const replaceable = blockedFamilies.filter((status) => status.replacement !== null)
  const unreplaceable = blockedFamilies.filter((status) => status.replacement === null)
  const blockedReason = unreplaceable.length > 0 ? t('blockedExpired', { names: unreplaceable.map((s) => s.name).join(', ') }) : null

  const switchExpired = useCallback(async () => {
    const targets = familyStatus.filter((status) => status.status !== 'current' && status.replacement)
    if (targets.length === 0) return
    const loaded = await ensureCatalog(targets.map((status) => status.replacement!.id))
    const details = { ...catalog, ...loaded }
    const messages: string[] = []
    setDocument((current) => ({
      ...current,
      families: current.families.map((family) => {
        const status = targets.find((s) => s.productFamilyId === family.productFamilyId)
        const newer = status?.replacement ? details[status.replacement.id] : undefined
        if (!status?.replacement || !newer) return family
        const switched = switchFamilyVersion(family, newer, family.productFamilyId ? details[family.productFamilyId] : undefined)
        messages.push(t('switchedFamily', { name: family.name, version: status.replacement.version }))
        if (switched.unmatched.length > 0) messages.push(t('switchedUnmatched', { name: family.name, items: switched.unmatched.join('; ') }))
        return switched.family
      }),
    }))
    setNotices((current) => [...current, ...messages])
  }, [familyStatus, catalog, ensureCatalog, t])

  // A draft moves onto the newer versions at once; a sent version only when asked (its edits become a new version).
  const autoSwitched = useRef(false)
  useEffect(() => {
    if (autoSwitched.current || !canEdit || version.status !== 'draft') return
    autoSwitched.current = true
    void switchExpired()
  }, [canEdit, version.status, switchExpired])

  // ── Live catalog prices ───────────────────────────────────────────────────
  const pricedKeys = useRef(new Map<string, string>())
  const hoursKeys = useRef(new Map<string, string>())
  useEffect(() => {
    for (const family of initialDetail.version.document.families) {
      if (!family.productFamilyId) continue
      for (const line of family.lines) {
        pricedKeys.current.set(line.id, catalogPricingKey(family.productFamilyId, line))
        hoursKeys.current.set(line.id, JSON.stringify([line.productLineId, line.options.map((o) => o.subCharacteristicId)]))
      }
    }
  }, [initialDetail])

  useEffect(() => {
    if (readOnly) return
    const pending: { familyId: string; line: QuoteLine & { productLineId: string } }[] = []
    for (const family of document.families) {
      for (const line of family.lines) {
        // A line with a typed-in €/pz forgets its catalog key, so "back to the price list" prices it again.
        if (line.priceMode === 'manual') pricedKeys.current.delete(line.id)
        else if (family.productFamilyId && line.productLineId !== null && pricedKeys.current.get(line.id) !== catalogPricingKey(family.productFamilyId, line)) {
          pending.push({ familyId: family.productFamilyId, line: { ...line, productLineId: line.productLineId } })
        }
      }
    }
    if (pending.length === 0) return
    const timer = setTimeout(async () => {
      const keys = new Map(pending.map(({ familyId, line }) => [line.id, catalogPricingKey(familyId, line)]))
      setPricing(new Set(keys.keys()))
      try {
        // The API prices at most PRICE_LINES_BATCH lines per request.
        const batches: (typeof pending)[] = []
        for (let start = 0; start < pending.length; start += PRICE_LINES_BATCH) batches.push(pending.slice(start, start + PRICE_LINES_BATCH))
        const results = await Promise.all(
          batches.map(async (batch) => {
            const response = await fetch('/api/sales-quotes/price-lines', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ lines: batch.map(({ familyId, line }) => priceLineRequest(familyId, line)) }),
            })
            if (!response.ok) throw new Error(await errorMessage(response, t('pricingFailed')))
            return ((await response.json()) as { lines: PricedLine[] }).lines
          }),
        )
        const priced = results.flat()
        const byKey = new Map(priced.map((result) => [result.key, result]))
        for (const [lineId, key] of keys) pricedKeys.current.set(lineId, key)
        setBreakdowns((current) => {
          const next = { ...current }
          for (const result of priced) {
            const key = keys.get(result.key)!
            next[result.key] = result.ok ? { key, breakdown: result.breakdown } : { key, error: result.error }
          }
          return next
        })
        setPriceErrors((current) => {
          const next = { ...current }
          for (const result of priced) {
            if (result.ok) delete next[result.key]
            else next[result.key] = result.error
          }
          return next
        })
        setDocument((current) => ({
          ...current,
          families: current.families.map((family) => ({
            ...family,
            lines: family.lines.map((line) => {
              const result = byKey.get(line.id)
              // Only if the line hasn't changed again (or gone manual) since it was sent.
              if (!result || !family.productFamilyId || line.priceMode !== 'catalog' || keys.get(line.id) !== catalogPricingKey(family.productFamilyId, line)) {
                return line
              }
              if (!result.ok) return { ...line, unitPrice: 0 }
              // The catalog's installation hours replace the line's when its catalog line or options change.
              const hoursKey = JSON.stringify([line.productLineId, line.options.map((o) => o.subCharacteristicId)])
              const takeHours = hoursKeys.current.get(line.id) !== hoursKey
              hoursKeys.current.set(line.id, hoursKey)
              return { ...line, unitPrice: result.unitPrice, unit: result.unit, installationHours: takeHours ? result.installationHours : line.installationHours }
            }),
          })),
        }))
      } catch (error) {
        showToast((error as Error).message || t('pricingFailed'), 'error')
      } finally {
        setPricing(new Set())
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [document, readOnly, t])

  // ── Unsaved changes ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  // ── Families ──────────────────────────────────────────────────────────────
  const setFamilies = (update: (families: QuoteFamily[]) => QuoteFamily[]) => setDocument((current) => ({ ...current, families: update(current.families) }))

  const addCatalogFamily = async (familyId: string) => {
    setPickerLoadingId(familyId)
    const loaded = catalog[familyId] ?? (await loadFamilyDetail(familyId))
    setPickerLoadingId(null)
    if (!loaded) {
      showToast(t('familyLoadFailed'), 'error')
      return
    }
    setCatalog((current) => ({ ...current, [familyId]: loaded }))
    requested.current.add(familyId)
    const family = familyFromCatalog(loaded)
    setNewFamilyId(family.id)
    setFamilies((current) => [...current, family])
    setPickerOpen(false)
  }
  const addEmptyFamily = () => {
    const family = emptyFamily(t('newFamilyName'))
    setNewFamilyId(family.id)
    setFamilies((current) => [...current, family])
    setPickerOpen(false)
  }
  const duplicateFamily = (index: number) => {
    const source = document.families[index]
    const copy: QuoteFamily = {
      ...source,
      id: newLocalId('f'),
      name: t('copyOf', { name: source.name }),
      lines: source.lines.map((line) => ({ ...line, id: newLocalId('l') })),
    }
    for (const [from, to] of source.lines.map((line, i) => [line.id, copy.lines[i].id] as const)) {
      const key = pricedKeys.current.get(from)
      if (key && source.productFamilyId) pricedKeys.current.set(to, key)
      const hours = hoursKeys.current.get(from)
      if (hours) hoursKeys.current.set(to, hours)
    }
    setNewFamilyId(copy.id)
    setFamilies((current) => [...current.slice(0, index + 1), copy, ...current.slice(index + 1)])
  }

  // ── Price breakdowns ──────────────────────────────────────────────────────
  // Lines priced in this session already have one; a line as saved (or an old revision's) gets it on demand.
  // Asked once per line and pricing key; a request that fails outright can be asked again.
  const breakdownRequested = useRef(new Set<string>())
  const requestBreakdown = useCallback(async (productFamilyId: string, line: QuoteLine) => {
    if (line.productLineId === null) return
    const key = catalogPricingKey(productFamilyId, line)
    const asked = `${line.id}\u0000${key}`
    if (breakdownRequested.current.has(asked)) return
    breakdownRequested.current.add(asked)
    const response = await fetch('/api/sales-quotes/price-lines', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines: [priceLineRequest(productFamilyId, { ...line, productLineId: line.productLineId })] }),
    }).catch(() => null)
    const [result] = response?.ok ? ((await response.json()) as { lines: PricedLine[] }).lines : []
    if (!result) {
      breakdownRequested.current.delete(asked)
      return
    }
    setBreakdowns((current) =>
      current[line.id]?.key === key ? current : { ...current, [line.id]: result.ok ? { key, breakdown: result.breakdown } : { key, error: result.error } },
    )
  }, [])

  // ── Saved texts ───────────────────────────────────────────────────────────
  const saveTemplate = useCallback(
    async (html: string, kind: TextKind = 'opening') => {
      const name = window.prompt(t('templateNamePrompt'))?.trim()
      if (!name) return
      const response = await fetch('/api/company/text-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, html, kind }),
      })
      if (!response.ok) {
        showToast(await errorMessage(response, t('templateSaveFailed')), 'error')
        return
      }
      const created = (await response.json()) as TextTemplate
      setTemplates((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name)))
      showToast(t('templateSaved', { name }))
    },
    [t],
  )

  // ── Saving, status, versions ──────────────────────────────────────────────
  const applyDetail = (next: SalesQuoteDetailResponse) => {
    setDetail(next)
    setDocument(next.version.document)
    setBaseline(JSON.stringify(next.version.document))
    const url = new URL(window.location.href)
    url.searchParams.set('version', String(next.version.version))
    url.searchParams.set('alternative', String(next.version.alternative))
    window.history.replaceState(null, '', url)
  }

  const variantCode = quoteVariantCode(version.version, version.alternative)

  /** Saves the document; `thenStatus` then moves the saved variant to that status (the v2 save dialog offers it). */
  const save = async (mode: 'update' | 'newVersion', thenStatus?: QuoteStatus) => {
    setSaving(true)
    setSaveError(null)
    try {
      const response = await fetch(`/api/sales-quotes/${quote.id}/versions/${version.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document, mode, baseRevision: version.revision }),
      })
      if (!response.ok) {
        setSaveError(await errorMessage(response, t('saveFailed')))
        return
      }
      let next = (await response.json()) as SalesQuoteDetailResponse
      if (thenStatus && thenStatus !== next.version.status) {
        const changed = await fetch(`/api/sales-quotes/${quote.id}/versions/${next.version.id}/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: thenStatus }),
        })
        if (changed.ok) next = (await changed.json()) as SalesQuoteDetailResponse
        else showToast(await errorMessage(changed, t('statusFailed')), 'error')
      }
      applyDetail(next)
      setNotices([])
      setSaveOpen(false)
      const savedCode = quoteVariantCode(next.version.version, next.version.alternative)
      showToast(mode === 'update' ? t('savedRevision', { version: savedCode }) : t('savedNewVersion', { version: savedCode }))
    } catch {
      setSaveError(t('saveFailedUnreachable'))
    } finally {
      setSaving(false)
    }
  }

  const setStatus = async (status: QuoteStatus) => {
    const response = await fetch(`/api/sales-quotes/${quote.id}/versions/${version.id}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (!response.ok) {
      showToast(await errorMessage(response, t('statusFailed')), 'error')
      return
    }
    applyDetail((await response.json()) as SalesQuoteDetailResponse)
    showToast(t('statusChanged'))
  }

  const selectVariant = (nextVersion: number, nextAlternative: number) => {
    if (nextVersion === version.version && nextAlternative === version.alternative) return
    if (dirty && !window.confirm(t('discardChanges'))) return
    const url = new URL(window.location.href)
    url.searchParams.set('version', String(nextVersion))
    url.searchParams.set('alternative', String(nextAlternative))
    window.location.assign(url)
  }

  const createAlternative = async () => {
    setActionBusy('alternative')
    try {
      const response = await fetch(`/api/sales-quotes/${quote.id}/versions/${version.id}/alternatives`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document }),
      })
      if (!response.ok) {
        showToast(await errorMessage(response, t('alternativeFailed')), 'error')
        return
      }
      const next = (await response.json()) as SalesQuoteDetailResponse
      applyDetail(next)
      showToast(t('alternativeCreated', { code: quoteVariantCode(next.version.version, next.version.alternative) }))
    } catch {
      showToast(t('alternativeFailed'), 'error')
    } finally {
      setActionBusy(null)
    }
  }

  const promoteVariant = async (variant: QuoteVariantRef) => {
    if (dirty && !window.confirm(t('discardChanges'))) return
    setActionBusy(variant.id)
    try {
      const response = await fetch(`/api/sales-quotes/${quote.id}/versions/${variant.id}/promote`, { method: 'POST' })
      if (!response.ok) {
        showToast(await errorMessage(response, t('promoteFailed')), 'error')
        return
      }
      const next = (await response.json()) as SalesQuoteDetailResponse
      applyDetail(next)
      setMatrixOpen(false)
      showToast(t('savedNewVersion', { version: quoteVariantCode(next.version.version, next.version.alternative) }))
    } catch {
      showToast(t('promoteFailed'), 'error')
    } finally {
      setActionBusy(null)
    }
  }

  const branchVariant = async (variant: QuoteVariantRef) => {
    if (dirty && !window.confirm(t('discardChanges'))) return
    setActionBusy(variant.id)
    try {
      const response = await fetch(`/api/sales-quotes/${quote.id}/versions/${variant.id}/branch`, { method: 'POST' })
      if (!response.ok) {
        showToast(await errorMessage(response, t('alternativeFailed')), 'error')
        return
      }
      const next = (await response.json()) as SalesQuoteDetailResponse
      applyDetail(next)
      setMatrixOpen(false)
      showToast(t('alternativeCreated', { code: quoteVariantCode(next.version.version, next.version.alternative) }))
    } catch {
      showToast(t('alternativeFailed'), 'error')
    } finally {
      setActionBusy(null)
    }
  }

  const toggleFavorite = async (variant: QuoteVariantRef = version) => {
    setActionBusy(variant.id)
    try {
      const response = await fetch(`/api/sales-quotes/${quote.id}/versions/${variant.id}/favorite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ favorite: !variant.isFavorite }),
      })
      if (!response.ok) {
        showToast(await errorMessage(response, t('favoriteFailed')), 'error')
        return
      }
      applyDetail((await response.json()) as SalesQuoteDetailResponse)
    } catch {
      showToast(t('favoriteFailed'), 'error')
    } finally {
      setActionBusy(null)
    }
  }

  const markFinal = async () => {
    setActionBusy('final')
    try {
      const response = await fetch(`/api/sales-quotes/${quote.id}/versions/${version.id}/final`, { method: 'POST' })
      if (!response.ok) {
        showToast(await errorMessage(response, t('finalFailed')), 'error')
        return
      }
      applyDetail((await response.json()) as SalesQuoteDetailResponse)
      showToast(t('markedFinal', { code: variantCode }))
    } catch {
      showToast(t('finalFailed'), 'error')
    } finally {
      setActionBusy(null)
    }
  }

  const setLabel = async (label: string) => {
    const response = await fetch(`/api/sales-quotes/${quote.id}/versions/${version.id}/label`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: label || null }),
    })
    if (!response.ok) {
      showToast(await errorMessage(response, t('labelFailed')), 'error')
      return
    }
    applyDetail((await response.json()) as SalesQuoteDetailResponse)
  }

  /** Changes the quote's own number. The document and its unsaved edits are left as they are. */
  const setReference = async (reference: string): Promise<boolean> => {
    const response = await fetch(`/api/sales-quotes/${quote.id}/reference`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference }),
    })
    if (!response.ok) {
      showToast(await errorMessage(response, t('referenceFailed')), 'error')
      return false
    }
    const saved = (await response.json()) as { reference: string }
    setDetail((current) => ({ ...current, quote: { ...current.quote, reference: saved.reference } }))
    return true
  }

  const openDuplicate = () => {
    if (dirty && !window.confirm(t('discardChanges'))) return
    setDuplicateReference(`${quote.reference} copy`)
    setDuplicateError(null)
    setDuplicateOpen(true)
  }

  const createDuplicate = async () => {
    const reference = duplicateReference.trim()
    if (!reference) {
      setDuplicateError(t('duplicateRequired'))
      return
    }
    setActionBusy('duplicate')
    setDuplicateError(null)
    try {
      const response = await fetch(`/api/sales-quotes/${quote.id}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ versionId: version.id, reference }),
      })
      const body = (await response.json().catch(() => null)) as { quote?: { id: string }; error?: string } | null
      if (!response.ok || !body?.quote) {
        setDuplicateError(body?.error ?? t('duplicateFailed'))
        return
      }
      setDuplicateOpen(false)
      router.push(quotePath(body.quote.id))
    } catch {
      setDuplicateError(t('duplicateFailed'))
    } finally {
      setActionBusy(null)
    }
  }

  const viewRevision = async (revision: number) => {
    const response = await fetch(`/api/sales-quotes/${quote.id}/versions/${version.id}/revisions/${revision}`)
    if (!response.ok) {
      showToast(t('historyFailed'), 'error')
      return
    }
    setViewing((await response.json()) as QuoteRevisionDetail)
    setHistoryOpen(false)
  }

  /**
   * After the preview window closes: its print settings are saved on the server as they change, so a clean editor
   * takes the saved version (and its revision) again. A dirty one keeps the user's edits; their save then reports the conflict.
   */
  const reloadAfterPreview = async () => {
    if (dirty) return
    try {
      const response = await fetch(`/api/sales-quotes/${quote.id}?version=${version.version}&alternative=${version.alternative}`, { cache: 'no-store' })
      if (!response.ok) return
      const next = (await response.json()) as SalesQuoteDetailResponse
      if (next.version.revision !== version.revision) applyDetail(next)
    } catch {
      // The editor keeps what it has; the next save reports a conflict if the settings changed.
    }
  }

  const openPreview = () => {
    const url = `${printPath(quote.id)}?version=${version.version}&alternative=${version.alternative}`
    if (dirty) {
      try {
        window.sessionStorage.setItem(previewStorageKey(quote.id), JSON.stringify(document))
      } catch {
        showToast(t('previewUnsavedFailed'), 'error')
        return
      }
      if (onPreview) onPreview(`${url}&unsaved=1`)
      else window.open(`${url}&unsaved=1`, '_blank')
      return
    }
    if (onPreview) onPreview(url)
    else window.open(url, '_blank')
  }

  const discountRequired = shown.families.some((family) => family.lines.some((line) => line.discountPct !== 0))
  const imageChoices = useMemo((): PrintImageChoice[] => {
    const choices: PrintImageChoice[] = []
    for (const family of shown.families) {
      if (!family.productFamilyId) continue
      const detail = catalog[family.productFamilyId]
      if (!detail) continue
      for (const image of detail.images) {
        if (!image.localPath) continue
        choices.push({
          id: image.id,
          productFamilyId: family.productFamilyId,
          title: image.title,
          familyName: family.name,
          sortOrder: image.sortOrder,
        })
      }
    }
    return choices.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
  }, [shown.families, catalog])
  const togglePrintImage = (imageId: string) => {
    setDocument((current) => {
      const excluded = current.printSettings.excludedImageIds ?? []
      const excludedImageIds = excluded.includes(imageId) ? excluded.filter((id) => id !== imageId) : [...excluded, imageId]
      return { ...current, printSettings: { ...current.printSettings, excludedImageIds } }
    })
  }
  const contextValue = useMemo(
    () => ({ readOnly, catalog, familyStatus, priceErrors, pricing, templates, saveTemplate, breakdowns, requestBreakdown }),
    [readOnly, catalog, familyStatus, priceErrors, pricing, templates, saveTemplate, breakdowns, requestBreakdown],
  )

  return {
    user,
    canEdit,
    detail,
    document,
    setDocument,
    viewing,
    setViewing,
    catalog,
    priceErrors,
    pricing,
    templates,
    notices,
    setNotices,
    pickerOpen,
    setPickerOpen,
    pickerLoadingId,
    newFamilyId,
    saveOpen,
    setSaveOpen,
    saving,
    saveError,
    setSaveError,
    historyOpen,
    setHistoryOpen,
    matrixOpen,
    setMatrixOpen,
    duplicateOpen,
    setDuplicateOpen,
    duplicateReference,
    setDuplicateReference,
    duplicateError,
    actionBusy,
    quote,
    version,
    familyStatus,
    readOnly,
    shown,
    dirty,
    total,
    replaceable,
    unreplaceable,
    blockedReason,
    switchExpired,
    setFamilies,
    addCatalogFamily,
    addEmptyFamily,
    duplicateFamily,
    saveTemplate,
    applyDetail,
    variantCode,
    save,
    setStatus,
    selectVariant,
    createAlternative,
    promoteVariant,
    branchVariant,
    toggleFavorite,
    markFinal,
    setLabel,
    setReference,
    openDuplicate,
    createDuplicate,
    viewRevision,
    openPreview,
    reloadAfterPreview,
    discountRequired,
    imageChoices,
    togglePrintImage,
    contextValue,
  }
}

export type QuoteEditorModel = ReturnType<typeof useQuoteEditorModel>
