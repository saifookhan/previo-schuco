'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { useLoadingTransition } from '@/components/ui/loading-region'
import { useRouter } from '@/i18n/navigation'
import { fromDraft, toDraft, type MatrixDraft } from '@/lib/pricing-matrix'
import { showToast } from '@/lib/toast'
import type { PricingMatrix } from '@/types/product-family'

/**
 * Editing one price table: `startEdit()` copies it into a text draft (blank cell = no price), the setters change
 * cells and the width/height steps, and `save()` checks the draft like the API does, then saves it. While no edit
 * is open `draft` is null.
 */
export const useMatrixDraft = (familyId: string, matrix: PricingMatrix) => {
  const t = useTranslations('productFamilyEdit')
  const router = useRouter()
  const { startTransition } = useLoadingTransition()
  const [draft, setDraft] = useState<MatrixDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const startEdit = () => {
    setDraft(toDraft(matrix))
    setError(null)
  }
  const cancel = () => {
    setDraft(null)
    setError(null)
  }

  const update = (fn: (d: MatrixDraft) => MatrixDraft) => setDraft((d) => (d ? fn(d) : d))

  const setWidth = (c: number, v: string) =>
    update((d) => ({ ...d, widths: d.widths.map((w, i) => (i === c ? v : w)) }))
  const setHeight = (r: number, v: string) =>
    update((d) => ({ ...d, heights: d.heights.map((h, i) => (i === r ? v : h)) }))
  const setCell = (r: number, c: number, v: string) =>
    update((d) => ({ ...d, cells: d.cells.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)) }))

  const addColumn = () =>
    update((d) => {
      const last = Number(d.widths[d.widths.length - 1])
      return {
        ...d,
        widths: [...d.widths, Number.isFinite(last) ? String(last + 200) : ''],
        cells: d.cells.map((row) => [...row, '']),
      }
    })
  const addRow = () =>
    update((d) => {
      const last = Number(d.heights[d.heights.length - 1])
      return {
        ...d,
        heights: [...d.heights, Number.isFinite(last) ? String(last + 200) : ''],
        cells: [...d.cells, d.widths.map(() => '')],
      }
    })
  const removeColumn = (c: number) =>
    update((d) => ({ ...d, widths: d.widths.filter((_, i) => i !== c), cells: d.cells.map((row) => row.filter((_, i) => i !== c)) }))
  const removeRow = (r: number) =>
    update((d) => ({ ...d, heights: d.heights.filter((_, i) => i !== r), cells: d.cells.filter((_, i) => i !== r) }))

  const save = async () => {
    if (!draft) return
    const parsed = fromDraft(draft)
    if (!parsed.ok) {
      setError(t(`matrixError.${parsed.error}`))
      return
    }

    setSaving(true)
    setError(null)
    try {
      const response = await fetch(`/api/product-families/${familyId}/matrices/${matrix.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.value),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        setError(data.error ? `${t('saveFailed')}: ${data.error}` : t('saveFailed'))
        return
      }
      showToast(t('matrixSaved'))
      // In the same transition as the refresh, so the edited values stay until the saved ones arrive.
      startTransition(() => {
        setDraft(null)
        router.refresh()
      })
    } catch {
      setError(t('saveFailedUnreachable'))
    } finally {
      setSaving(false)
    }
  }

  return { draft, saving, error, startEdit, cancel, setWidth, setHeight, setCell, addColumn, addRow, removeColumn, removeRow, save }
}
