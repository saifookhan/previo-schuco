'use client'

import {
  isEditableQuoteStatus,
  quoteDocumentSchema,
  type QuoteDocument,
  type QuotePrintData,
  type QuotePrintFamilyImage,
  type QuotePrintSettings,
} from '@schuco/contracts'
import { useTranslations } from 'next-intl'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { previewStorageKey } from '@/components/quote-editor/preview-storage'
import { showToast } from '@/lib/toast'

import type { PrintImageChoice } from './quote-image-choices'

export interface ContentItem {
  key: string
  element: ReactNode
  /** Keep this item on the same page as the next one (a family's header with its first line). */
  keepWithNext?: boolean
}

export const familyImageSrc = (image: QuotePrintFamilyImage): string => `/api/product-families/${image.productFamilyId}/images/${image.id}`

/** Managed pictures (the first three slots) sit with the family; the rest are collected for the end. */
export const imagesFor = (
  familyImages: QuotePrintFamilyImage[],
  productFamilyId: string | null,
  managed: boolean,
  excluded: ReadonlySet<string>,
): QuotePrintFamilyImage[] =>
  productFamilyId
    ? familyImages.filter((image) => image.productFamilyId === productFamilyId && (image.sortOrder < 3) === managed && !excluded.has(image.id))
    : []

/** Fills pages top-down; an item that doesn't fit starts a new page, and a family header takes its first line along. */
const groupIntoPages = (items: ContentItem[], heights: Map<string, number>, pageHeight: number): ContentItem[][] => {
  const pages: ContentItem[][] = [[]]
  let current = 0
  items.forEach((item, index) => {
    const height = heights.get(item.key) ?? 20
    const needed = item.keepWithNext && index + 1 < items.length ? height + (heights.get(items[index + 1].key) ?? 20) : height
    if (pages[pages.length - 1].length > 0 && current + needed > pageHeight) {
      pages.push([])
      current = 0
    }
    pages[pages.length - 1].push(item)
    current += height
  })
  return pages.filter((page) => page.length > 0)
}

/**
 * Lays the items out on pages of `pageHeight` px: render every item once into the hidden `measureRef`
 * container (as wide as a page's content), and `pages` follows from their heights.
 */
export const usePrintPages = (items: ContentItem[], pageHeight: number) => {
  const [pages, setPages] = useState<ContentItem[][] | null>(null)
  const measureRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const container = measureRef.current
    if (!container) return
    const measure = () => {
      const heights = new Map<string, number>()
      for (const element of Array.from(container.children)) {
        const key = (element as HTMLElement).dataset.key
        if (key) heights.set(key, element.getBoundingClientRect().height)
      }
      const grouped = groupIntoPages(items, heights, pageHeight)
      setPages(grouped.length > 0 ? grouped : [[]])
    }
    measure()
    // Logos, inline images and a web font arriving late change the heights.
    let cancelled = false
    void document.fonts?.ready.then(() => !cancelled && measure())
    const images = Array.from(container.querySelectorAll('img')).filter((image) => !image.complete)
    images.forEach((image) => image.addEventListener('load', measure, { once: true }))
    return () => {
      cancelled = true
      images.forEach((image) => image.removeEventListener('load', measure))
    }
  }, [items, pageHeight])

  return { pages, measureRef }
}

/**
 * The document a print preview shows: the saved version, or with `unsaved` the editor's draft handed over in
 * sessionStorage. Print settings changed here are saved on the version (when it can still be edited), or kept
 * with the draft.
 */
export const useQuotePrintDocument = (data: QuotePrintData, unsaved: boolean) => {
  const t = useTranslations('quotePrint')
  const [document, setDocumentState] = useState<QuoteDocument | null>(unsaved ? null : data.version.document)
  // Read by changeSettings, so two quick changes build on each other rather than on the same render's document.
  const documentRef = useRef(document)
  const setDocument = (next: QuoteDocument | null) => {
    documentRef.current = next
    setDocumentState(next)
  }
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const [familyImages, setFamilyImages] = useState(data.familyImages)
  const requestedFamilies = useRef(new Set(data.familyImages.map((image) => image.productFamilyId)))
  const revisionRef = useRef(data.version.revision)

  useEffect(() => {
    if (!unsaved) return
    try {
      const raw = window.sessionStorage.getItem(previewStorageKey(data.quote.id))
      const parsed = raw ? quoteDocumentSchema.safeParse(JSON.parse(raw)) : null
      if (parsed?.success) {
        documentRef.current = parsed.data
        setDocumentState(parsed.data)
      } else setFailed(true)
    } catch {
      setFailed(true)
    }
  }, [unsaved, data.quote.id])

  const discountRequired = document?.families.some((family) => family.lines.some((line) => line.discountPct !== 0)) ?? false

  // The discount column always prints while a line has a discount (memoized: pagination re-measures on every new document).
  const shown = useMemo(() => {
    if (!document) return null
    return discountRequired && !document.printSettings.showDiscount ? { ...document, printSettings: { ...document.printSettings, showDiscount: true } } : document
  }, [document, discountRequired])

  // An unsaved preview can name a family the saved print payload does not include yet.
  const imageFamilyIds = shown?.printSettings.showImages
    ? [...new Set(shown.families.flatMap((family) => (family.productFamilyId ? [family.productFamilyId] : [])))].join(',')
    : ''
  useEffect(() => {
    const missing = imageFamilyIds.split(',').filter((id) => id && !requestedFamilies.current.has(id))
    if (missing.length === 0) return
    missing.forEach((id) => requestedFamilies.current.add(id))
    let cancelled = false
    let finished = false
    void Promise.all(
      missing.map(async (id) => {
        const response = await fetch(`/api/product-families/${id}`)
        if (!response.ok) return []
        const detail = (await response.json()) as { images?: { id: string; title: string | null; localPath: string | null; sortOrder: number }[] }
        return (detail.images ?? [])
          .filter((image) => image.localPath)
          .map((image) => ({ productFamilyId: id, id: image.id, title: image.title, sortOrder: image.sortOrder }))
      }),
    ).then((groups) => {
      finished = true
      if (!cancelled) setFamilyImages((current) => [...current, ...groups.flat()])
    })
    return () => {
      cancelled = true
      if (!finished) missing.forEach((id) => requestedFamilies.current.delete(id))
    }
  }, [imageFamilyIds])

  const imageChoices = useMemo((): PrintImageChoice[] => {
    const familyNameById = new Map((shown?.families ?? []).flatMap((family) => (family.productFamilyId ? [[family.productFamilyId, family.name] as const] : [])))
    return familyImages
      .map((image) => ({
        id: image.id,
        productFamilyId: image.productFamilyId,
        title: image.title,
        familyName: familyNameById.get(image.productFamilyId) ?? '',
        sortOrder: image.sortOrder,
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
  }, [familyImages, shown?.families])

  /** Settings changed on a version that can't be edited any more (sent, accepted…) only apply to this preview. */
  const changeSettings = async (change: (settings: QuotePrintSettings) => QuotePrintSettings) => {
    const document = documentRef.current
    if (!document || savingRef.current) return
    const updated: QuoteDocument = { ...document, printSettings: change(document.printSettings) }
    setDocument(updated)
    if (!unsaved && !isEditableQuoteStatus(data.version.status)) return
    if (unsaved) {
      try {
        window.sessionStorage.setItem(previewStorageKey(data.quote.id), JSON.stringify(updated))
      } catch {
        // The open preview still shows the choice; only a reload would lose it.
      }
      return
    }
    savingRef.current = true
    setSaving(true)
    try {
      const response = await fetch(`/api/sales-quotes/${data.quote.id}/versions/${data.version.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document: updated, mode: 'update', baseRevision: revisionRef.current }),
      })
      if (!response.ok) {
        setDocument(document)
        showToast(t('saveSettingsFailed'))
        return
      }
      const next = (await response.json()) as { version: { revision: number; document: QuoteDocument } }
      revisionRef.current = next.version.revision
      setDocument(next.version.document)
    } catch {
      setDocument(document)
      showToast(t('saveSettingsFailed'))
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const toggleImage = (imageId: string) =>
    void changeSettings((settings) => {
      const excluded = settings.excludedImageIds ?? []
      return { ...settings, excludedImageIds: excluded.includes(imageId) ? excluded.filter((id) => id !== imageId) : [...excluded, imageId] }
    })

  return { shown, savedSettings: document?.printSettings ?? null, failed, saving, familyImages, imageChoices, discountRequired, changeSettings, toggleImage }
}
