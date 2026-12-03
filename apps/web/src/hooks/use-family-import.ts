'use client'

import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'

import { EMPTY_PRODUCT_FAMILY_DETAILS, useProductFamilyDetailsError, type ProductFamilyDetails } from '@/components/product-family-details-fields'
import { useValiditySaveError } from '@/components/product-family-price-validity'
import { useRouter } from '@/i18n/navigation'
import { showToast } from '@/lib/toast'
import { priceValidityToday, type ProductFamilyImportPreview } from '@schuco/contracts'

/** Upload as a new version of this family; omitted, the file is imported as a new family. */
export type FamilyImportVersion = {
  familyId: string
  familyName: string
  readyForInvoicing: boolean
  /** The last day any version is valid, when they all end — the new version's dates start after it. */
  lastValidTo: string | null
}

export const IMPORT_COUNT_KEYS = ['productLines', 'characteristics', 'options', 'priceTables', 'relations', 'images'] as const

/** Today, or the day after `lastValidTo` when that is later: versions of a family can't share a day. */
const firstFreeDay = (lastValidTo: string | null): string => {
  const today = priceValidityToday()
  if (!lastValidTo || lastValidTo < today) return today
  const next = new Date(`${lastValidTo}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return next.toISOString().slice(0, 10)
}

/**
 * Excel upload in two steps: the picked file is first checked in memory by the API (nothing saved), then the dialog
 * shows what it holds and asks for the name, price validity, whether to publish and whether it is ready for
 * invoicing. Only `save` stores anything — the same file is sent again with the confirmed fields — and then opens
 * the family at `hrefOf(id)`. `inputRef` goes on the hidden file input; `pick` opens it.
 */
export const useFamilyImport = (version: FamilyImportVersion | undefined, hrefOf: (id: string) => string) => {
  const t = useTranslations('productFamilyUpload')
  const saveError = useValiditySaveError()
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [checking, setChecking] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<ProductFamilyImportPreview | null>(null)
  // A new version starts as ready for invoicing as the version it replaces; a new family starts not ready.
  const initialFields: ProductFamilyDetails = { ...EMPTY_PRODUCT_FAMILY_DETAILS, readyForInvoicing: version?.readyForInvoicing ?? false }
  const [fields, setFields] = useState<ProductFamilyDetails>(initialFields)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dateError = useProductFamilyDetailsError()(fields)
  // Bumped on every close, so a file check still running when the dialog is closed can't reopen it.
  const session = useRef(0)

  const pick = () => inputRef.current?.click()

  const reset = () => {
    session.current += 1
    setPreview(null)
    setFile(null)
    setError(null)
    setFields(initialFields)
  }

  const close = () => {
    if (!saving) reset()
  }

  const set = <K extends keyof ProductFamilyDetails>(key: K, value: ProductFamilyDetails[K]) => setFields((current) => ({ ...current, [key]: value }))

  const onFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]
    e.target.value = ''
    if (!picked) {
      return
    }

    const started = session.current
    // A first file starts from the family as it is now (its "ready for invoicing" may have changed since the page
    // loaded); "Choose another file" keeps what was already typed.
    const reopening = preview !== null
    setChecking(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append('file', picked)
      const response = await fetch('/api/product-families/import/preview', { method: 'POST', body: formData })
      // A proxy's 413 or 502 page isn't JSON: still a refusal of the file, not an unreachable server.
      const data = (await response.json().catch(() => null)) as (ProductFamilyImportPreview & { error?: string }) | null
      if (started !== session.current) return
      if (!response.ok || !data) {
        const reason = data?.error ?? (response.ok ? null : `HTTP ${response.status}`)
        showToast(reason ? `${t('checkFailed')}: ${reason}` : t('checkFailed'), 'error')
        return
      }
      setFields((current) => ({
        ...(reopening ? current : initialFields),
        name: data.family.name,
        priceValidFrom: (reopening ? current.priceValidFrom : '') || firstFreeDay(version?.lastValidTo ?? null),
      }))
      setFile(picked)
      setPreview(data)
    } catch {
      if (started === session.current) showToast(t('checkFailedUnreachable'), 'error')
    } finally {
      setChecking(false)
    }
  }

  const save = async () => {
    if (!file || dateError) {
      return
    }
    setSaving(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('name', fields.name)
      formData.append('priceValidFrom', fields.priceValidFrom)
      formData.append('priceValidTo', fields.priceValidTo)
      formData.append('publish', String(fields.publish))
      formData.append('readyForInvoicing', String(fields.readyForInvoicing))
      const url = version ? `/api/product-families/${version.familyId}/new-version` : '/api/product-families/import'
      const response = await fetch(url, { method: 'POST', body: formData })
      const data = ((await response.json().catch(() => null)) ?? { error: `HTTP ${response.status}` }) as {
        error?: string
        family?: { id: string; name: string; version: number }
      }
      if (!response.ok || !data.family) {
        setError(saveError(data, t('saveFailed')))
        return
      }
      reset()
      showToast(version ? t('versionSaved', { version: data.family.version }) : t('familySaved', { name: data.family.name }))
      router.push(hrefOf(data.family.id))
      router.refresh()
    } catch {
      setError(t('saveFailedUnreachable'))
    } finally {
      setSaving(false)
    }
  }

  return { inputRef, checking, file, preview, fields, setFields, set, saving, error, dateError, pick, close, onFileSelected, save }
}
