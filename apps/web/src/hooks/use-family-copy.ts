'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { useProductFamilyDetailsError, type ProductFamilyDetails } from '@/components/product-family-details-fields'
import { useLoadingTransition } from '@/components/ui/loading-region'
import { useRouter } from '@/i18n/navigation'
import { showToast } from '@/lib/toast'
import { priceValidityStatus, priceValidityToday } from '@schuco/contracts'

/** What the copy dialog asks; `technicalName` only where the dialog shows it (null leaves the original's). */
export type FamilyCopyDetails = ProductFamilyDetails & { technicalName: string | null }

/**
 * The "copy as a new family" dialog's state: `start` fills it from the family (an expired range starts from today,
 * as a copy nobody can quote from is no use), `save` creates the copy and opens it at `hrefOf(copyId)`.
 */
export const useFamilyCopy = ({
  familyId,
  familyName,
  validity,
  readyForInvoicing,
  hrefOf,
}: {
  familyId: string
  familyName: string
  validity: { priceValidFrom: string | null; priceValidTo: string | null }
  readyForInvoicing: boolean
  hrefOf: (id: string) => string
}) => {
  const t = useTranslations('productFamilyActions')
  const router = useRouter()
  // Refreshes run in the page's loading region, so it shows it is reloading (ADR 0014).
  const { startTransition } = useLoadingTransition()
  const [details, setDetails] = useState<FamilyCopyDetails | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const detailsError = useProductFamilyDetailsError()
  const dateError = details ? detailsError(details) : null

  /** Opens the dialog; `technicalName` is the field's starting text, for a dialog that lets it be changed. */
  const start = (technicalName: string | null = null) => {
    setError(null)
    const today = priceValidityToday()
    const expired = priceValidityStatus(validity, today) === 'expired'
    setDetails({
      name: t('copyName', { name: familyName }).slice(0, 200),
      priceValidFrom: expired ? today : (validity.priceValidFrom ?? today),
      priceValidTo: expired ? '' : (validity.priceValidTo ?? ''),
      publish: false,
      readyForInvoicing,
      technicalName,
    })
  }

  const close = () => {
    if (!saving) setDetails(null)
  }

  const update = (change: (current: FamilyCopyDetails) => FamilyCopyDetails) => setDetails((current) => (current ? change(current) : current))

  const save = async () => {
    if (!details || dateError || details.name.trim() === '') return
    setSaving(true)
    setError(null)
    try {
      const response = await fetch(`/api/product-families/${familyId}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: details.name,
          priceValidFrom: details.priceValidFrom,
          priceValidTo: details.priceValidTo || null,
          publish: details.publish,
          readyForInvoicing: details.readyForInvoicing,
          ...(details.technicalName === null ? {} : { technicalName: details.technicalName }),
        }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string; family?: { id: string; name: string } }
      if (!response.ok || !data.family) {
        setError(data.error ? `${t('duplicateFailed')}: ${data.error}` : t('duplicateFailed'))
        // The family may be gone (deleted elsewhere) — let the page behind the dialog catch up.
        startTransition(() => router.refresh())
        return
      }
      setDetails(null)
      showToast(t('duplicateSuccess', { name: data.family.name }))
      router.push(hrefOf(data.family.id))
      // Also busts the list page's client router cache, so it doesn't
      // show stale (pre-duplicate) data the next time it's visited.
      startTransition(() => router.refresh())
    } catch {
      setError(t('duplicateFailedUnreachable'))
    } finally {
      setSaving(false)
    }
  }

  return { details, error, saving, dateError, start, close, update, save }
}
