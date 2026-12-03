'use client'

import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'

import { useLoadingTransition } from '@/components/ui/loading-region'
import { useRouter } from '@/i18n/navigation'
import { showToast } from '@/lib/toast'
import type { FamilyShareItemDto, FamilyShareableItem, FamilySharesResponse } from '@schuco/contracts'

export const SHARE_FIELDS = ['discountPct', 'markupPct', 'installationHours'] as const
export type ShareField = (typeof SHARE_FIELDS)[number]
/** One line's or option's values, kept as text while typing so "12." and "" don't fight the input. */
export type ShareValues = Record<ShareField, string>
export const SHARE_UNIT: Record<ShareField, string> = { discountPct: '%', markupPct: '%', installationHours: 'h' }

/** The family's lines, then its options under each characteristic, as the share dialogs list them. */
export const shareItemGroups = (items: FamilyShareableItem[]) => {
  const options = new Map<string, FamilyShareableItem[]>()
  for (const option of items.filter((item) => item.kind === 'option')) {
    options.set(option.characteristicName ?? '', [...(options.get(option.characteristicName ?? '') ?? []), option])
  }
  return { lines: items.filter((item) => item.kind === 'line'), options: [...options] }
}

/** A typed value as a number, also with a decimal comma ("12,5"). */
const parseValue = (text: string) => Number(text.trim().replace(',', '.'))

export interface ShareRow {
  companyId: string
  companyName: string
  open: boolean
  /** Started from what the company got on another version of the family. */
  fromPrevious: boolean
  values: Record<string, ShareValues>
}

const asText = (items: Array<Pick<FamilyShareItemDto, 'id' | ShareField>>): Record<string, ShareValues> =>
  Object.fromEntries(
    items.map((item) => [
      item.id,
      { discountPct: String(item.discountPct), markupPct: String(item.markupPct), installationHours: String(item.installationHours) },
    ]),
  )

/** The valid range of each value: discount 0–100 %, markup 0–10000 % (100 = none), hours ≥ 0. */
const inRange = (field: ShareField, value: number) =>
  Number.isFinite(value) && value >= 0 && (field === 'discountPct' ? value <= 100 : field === 'markupPct' ? value <= 10000 : true)

/**
 * The share dialog's state: which connected partners get the family and, for each, the discount, markup and
 * installation hours it gets on every product line and option — starting from what it got on another version of
 * the family, else from the family's own (Excel) values. `load` fetches it; `save` stores it and refreshes the page.
 */
export const useFamilyShares = (familyId: string) => {
  const t = useTranslations('productFamilyShare')
  const router = useRouter()
  // Refreshes run in the page's loading region, so it shows it is reloading (ADR 0014).
  const { startTransition } = useLoadingTransition()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [rows, setRows] = useState<ShareRow[]>([])
  const [items, setItems] = useState<FamilyShareableItem[]>([])
  const [previous, setPrevious] = useState<FamilySharesResponse['previous']>([])
  const [targets, setTargets] = useState<Array<{ id: string; name: string }>>([])
  // Only what the latest load returned can be saved: never an empty or earlier list after a failed load.
  const [loaded, setLoaded] = useState(false)
  const latestLoad = useRef(0)

  const load = async () => {
    const request = ++latestLoad.current
    const isCurrent = () => request === latestLoad.current
    setLoading(true)
    setLoaded(false)
    setError(null)
    setRows([])
    setItems([])
    setPrevious([])
    setTargets([])
    try {
      const response = await fetch(`/api/product-families/${familyId}/shares`, { cache: 'no-store' })
      const data = (await response.json().catch(() => ({}))) as Partial<FamilySharesResponse> & { error?: string }
      if (!isCurrent()) return
      if (!response.ok || !data.shares || !data.targets) {
        setError(data.error ? `${t('loadFailed')}: ${data.error}` : t('loadFailed'))
        return
      }
      setTargets(data.targets)
      setItems(data.items ?? [])
      setPrevious(data.previous ?? [])
      setRows(
        data.shares.map((share) => ({
          companyId: share.companyId,
          companyName: share.companyName,
          open: false,
          fromPrevious: false,
          values: { ...asText(data.items ?? []), ...asText(share.items) },
        })),
      )
      setLoaded(true)
    } catch {
      if (isCurrent()) setError(t('loadFailed'))
    } finally {
      if (isCurrent()) setLoading(false)
    }
  }

  const add = (target: { id: string; name: string }) => {
    const before = previous.find((p) => p.companyId === target.id)
    setRows((prev) => [
      ...prev.map((row) => ({ ...row, open: false })),
      {
        companyId: target.id,
        companyName: target.name,
        open: true,
        fromPrevious: Boolean(before?.items.length),
        values: { ...asText(items), ...asText(before?.items ?? []) },
      },
    ])
  }

  const remove = (companyId: string) => setRows((prev) => prev.filter((row) => row.companyId !== companyId))

  const toggle = (companyId: string) => setRows((prev) => prev.map((row) => (row.companyId === companyId ? { ...row, open: !row.open } : row)))

  const setValue = (companyId: string, itemId: string, field: ShareField, value: string) =>
    setRows((prev) =>
      prev.map((row) =>
        row.companyId === companyId ? { ...row, values: { ...row.values, [itemId]: { ...row.values[itemId]!, [field]: value } } } : row,
      ),
    )

  /** One value for every line and option the company gets (the design's per-company Discount and Markup). */
  const setAll = (companyId: string, field: ShareField, value: string) =>
    setRows((prev) =>
      prev.map((row) =>
        row.companyId === companyId
          ? { ...row, values: Object.fromEntries(items.map((item) => [item.id, { ...row.values[item.id]!, [field]: value }])) }
          : row,
      ),
    )

  /** Stores the sharing; false (with `error` set) when a value is invalid or the save failed. */
  const save = async (): Promise<boolean> => {
    if (!loaded) return false
    // A blank or invalid value: open that company and say so, rather than saving a default in its place.
    const valueOf = (row: ShareRow, itemId: string, field: ShareField) => row.values[itemId]?.[field]?.trim() ?? ''
    const invalid = rows.find((row) =>
      items.some((item) => SHARE_FIELDS.some((f) => valueOf(row, item.id, f) === '' || !inRange(f, parseValue(valueOf(row, item.id, f))))),
    )
    if (invalid) {
      setRows((prev) => prev.map((row) => (row.companyId === invalid.companyId ? { ...row, open: true } : row)))
      setError(t('valuesInvalid', { name: invalid.companyName }))
      return false
    }
    const shares = rows.map((row) => ({
      companyId: row.companyId,
      items: items.map((item) => ({
        kind: item.kind,
        id: item.id,
        discountPct: parseValue(valueOf(row, item.id, 'discountPct')),
        markupPct: parseValue(valueOf(row, item.id, 'markupPct')),
        installationHours: parseValue(valueOf(row, item.id, 'installationHours')),
      })),
    }))
    setSaving(true)
    setError(null)
    try {
      const response = await fetch(`/api/product-families/${familyId}/shares`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shares }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        setError(data.error ? `${t('saveFailed')}: ${data.error}` : t('saveFailed'))
        return false
      }
      showToast(t('saved', { count: shares.length }))
      startTransition(() => router.refresh())
      return true
    } catch {
      setError(t('saveFailedUnreachable'))
      return false
    } finally {
      setSaving(false)
    }
  }

  const available = targets.filter((c) => !rows.some((row) => row.companyId === c.id))

  return { loading, loaded, saving, error, rows, items, targets, available, load, add, remove, toggle, setValue, setAll, save }
}
