'use client'

import type { PricedLine, QuoteFamilyStatus, QuoteLine, TextKind, TextTemplate } from '@schuco/contracts'
import { createContext, useContext } from 'react'

import type { ProductFamilyDetail } from '@/types/product-family'

/** Why a catalog line has no price right now (no size, a size out of the table, …). */
export type LinePriceErrors = Record<string, string>

/**
 * How a catalog line's €/pz adds up (its own price, then each option's), or why it can't be priced,
 * by line id; `key` is the line's `catalogPricingKey` it was worked out for, so a stale one is never shown.
 */
export type LineBreakdowns = Record<string, { key: string } & ({ breakdown: Extract<PricedLine, { ok: true }>['breakdown'] } | { error: string })>

export interface QuoteEditorContextValue {
  /** Nothing can be changed (an old revision is shown). */
  readOnly: boolean
  /** The catalog families the document uses, by id, once loaded. */
  catalog: Record<string, ProductFamilyDetail>
  familyStatus: QuoteFamilyStatus[]
  priceErrors: LinePriceErrors
  /** Lines whose catalog price is being fetched. */
  pricing: Set<string>
  templates: TextTemplate[]
  saveTemplate: (html: string, kind?: TextKind) => void
  /** Each catalog line's price breakdown, once priced in this session. */
  breakdowns: LineBreakdowns
  /** Prices one catalog line just for its breakdown (the line itself doesn't change). */
  requestBreakdown: (productFamilyId: string, line: QuoteLine) => void
}

const QuoteEditorContext = createContext<QuoteEditorContextValue | null>(null)

export const QuoteEditorProvider = QuoteEditorContext.Provider

export const useQuoteEditor = (): QuoteEditorContextValue => {
  const value = useContext(QuoteEditorContext)
  if (!value) throw new Error('useQuoteEditor must be used inside QuoteEditorProvider')
  return value
}
