import { z } from 'zod'

import { businessUnitSchema, companyProfileSchema, salesContactSchema } from './company-profile'
import { quoteDocumentSchema, quoteHeaderSchema } from './quote-document'

/**
 * The client's six statuses: draft = In inserimento, invoiced = Finalizzata, accepted = Offerta vinta,
 * lost = Offerta persa, on_hold = Sospesa, archived = Archiviata.
 */
export const quoteStatusSchema = z.enum(['draft', 'invoiced', 'accepted', 'lost', 'on_hold', 'archived'])
export type QuoteStatus = z.infer<typeof quoteStatusSchema>

/** A variant can be fixed in place only while it is a draft (In inserimento). Every other status stays as saved. */
export const isEditableQuoteStatus = (status: QuoteStatus): boolean => status === 'draft'

/** `V1A2` — version and alternative, the code shown on the quote. */
export const quoteVariantCode = (version: number, alternative: number): string => `V${version}A${alternative}`

/** The latest of some variants: the highest version, then the highest alternative. Null for none. */
export const highestVariant = <T extends { version: number; alternative: number }>(variants: readonly T[]): T | null => {
  if (variants.length === 0) return null
  return variants.reduce((best, variant) => {
    if (variant.version !== best.version) return variant.version > best.version ? variant : best
    return variant.alternative > best.alternative ? variant : best
  })
}

/**
 * The quote's preferred variant: the one marked (there is only ever one), else the most recent.
 * Marking is stored as `isFinal`; the dashboard counts the preferred variant of each quote.
 */
export const preferredVariant = <T extends { version: number; alternative: number; isFinal: boolean }>(variants: readonly T[]): T | null =>
  highestVariant(variants.filter((variant) => variant.isFinal)) ?? highestVariant(variants)

/** One version+alternative in the switcher and on the quotes list. */
export const quoteVariantRefSchema = z.object({
  id: z.string().uuid(),
  version: z.number().int(),
  alternative: z.number().int(),
  label: z.string().nullable(),
  /** Marked as the quote's preferred variant (only one is). With none marked, the most recent is preferred. */
  isFinal: z.boolean(),
  /** A variant the company wants to come back to. Independent of `isFinal`, and not limited to one. */
  isFavorite: z.boolean(),
  status: quoteStatusSchema,
  totalPrice: z.string(),
  updatedAt: z.string().datetime(),
})
export type QuoteVariantRef = z.infer<typeof quoteVariantRefSchema>

/** One quote in the quotes list. Customer, status and total are alternative 1 of the latest version. */
export const quoteSummarySchema = z.object({
  id: z.string().uuid(),
  reference: z.string(),
  status: quoteStatusSchema,
  customerName: z.string(),
  projectLocation: z.string().nullable(),
  totalPrice: z.string(),
  latestVersion: z.number().int(),
  /** Null while the quote is on the list; set once a company admin archives it. */
  archivedAt: z.string().datetime().nullable(),
  /** Every saved variant, oldest version first. */
  variants: z.array(quoteVariantRefSchema),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  /** Latest version's `sent_at`, when that version has been sent. */
  sentAt: z.string().datetime().nullable(),
  /** User who created the quote, when the row still points at one. */
  createdByUserId: z.string().uuid().nullable(),
})
export type QuoteSummary = z.infer<typeof quoteSummarySchema>

export const quoteUserRefSchema = z.object({ id: z.string().uuid(), name: z.string().nullable() }).nullable()

/** One variant in the version switcher. */
export const quoteVersionRefSchema = quoteVariantRefSchema
export type QuoteVersionRef = QuoteVariantRef

export const quoteVersionSchema = z.object({
  id: z.string().uuid(),
  quoteId: z.string().uuid(),
  version: z.number().int(),
  alternative: z.number().int(),
  label: z.string().nullable(),
  isFinal: z.boolean(),
  isFavorite: z.boolean(),
  status: quoteStatusSchema,
  /** How many times it was saved; a save must name the revision it was based on. */
  revision: z.number().int(),
  document: quoteDocumentSchema,
  totalPrice: z.string(),
  createdBy: quoteUserRefSchema,
  updatedBy: quoteUserRefSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  sentAt: z.string().datetime().nullable(),
})
export type QuoteVersion = z.infer<typeof quoteVersionSchema>

/**
 * Whether a catalog family used by the version can still price it: `current` (valid today),
 * `expired`/`upcoming` (its price validity), `unpublished`. For an expired or unpublished family,
 * `replacement` is the newest version of it that is valid today, if any.
 */
export const quoteFamilyStatusSchema = z.object({
  productFamilyId: z.string().uuid(),
  name: z.string(),
  version: z.number().int(),
  status: z.enum(['current', 'expired', 'upcoming', 'unpublished']),
  priceValidTo: z.string().nullable(),
  replacement: z.object({ id: z.string().uuid(), version: z.number().int(), name: z.string() }).nullable(),
})
export type QuoteFamilyStatus = z.infer<typeof quoteFamilyStatusSchema>

/** GET /api/sales-quotes/:id(?version=n&alternative=m) */
export const salesQuoteDetailResponseSchema = z.object({
  quote: quoteSummarySchema,
  versions: z.array(quoteVersionRefSchema),
  version: quoteVersionSchema,
  familyStatus: z.array(quoteFamilyStatusSchema),
})
export type SalesQuoteDetailResponse = z.infer<typeof salesQuoteDetailResponseSchema>

/** POST /api/sales-quotes */
export const createSalesQuoteRequestSchema = z.object({
  reference: z.string().trim().min(1).max(100),
  header: quoteHeaderSchema.partial({ quoteDate: true, notes: true }),
})
export type CreateSalesQuoteRequest = z.infer<typeof createSalesQuoteRequestSchema>

/** POST /api/sales-quotes/:id/duplicate — one variant becomes a new quote's V1A1. */
export const duplicateSalesQuoteRequestSchema = z.object({
  versionId: z.string().uuid(),
  reference: z.string().trim().min(1).max(100),
})
export type DuplicateSalesQuoteRequest = z.infer<typeof duplicateSalesQuoteRequestSchema>

/** POST /api/sales-quotes/:id/archive and the product-family equivalent. */
export const setFavoriteRequestSchema = z.object({ favorite: z.boolean() })
export type SetFavoriteRequest = z.infer<typeof setFavoriteRequestSchema>

export const setArchivedRequestSchema = z.object({ archived: z.boolean() })
export type SetArchivedRequest = z.infer<typeof setArchivedRequestSchema>

/** POST /api/sales-quotes/:id/versions/:versionId/alternatives — copy the open document as the next A. */
export const createQuoteAlternativeRequestSchema = z.object({
  document: quoteDocumentSchema,
})
export type CreateQuoteAlternativeRequest = z.infer<typeof createQuoteAlternativeRequestSchema>

/** PATCH /api/sales-quotes/:id/reference — the quote's own number, changed by hand. */
export const setQuoteReferenceRequestSchema = z.object({ reference: z.string().trim().min(1).max(100) })
export type SetQuoteReferenceRequest = z.infer<typeof setQuoteReferenceRequestSchema>

/** PATCH /api/sales-quotes/:id/versions/:versionId/label */
export const setQuoteVariantLabelRequestSchema = z.object({
  label: z
    .string()
    .trim()
    .max(120)
    .nullable()
    .transform((value) => (value ? value : null)),
})
export type SetQuoteVariantLabelRequest = z.infer<typeof setQuoteVariantLabelRequestSchema>

/**
 * PUT /api/sales-quotes/:id/versions/:versionId — `update` fixes this version in place (drafts
 * only), `newVersion` saves the document as the next version and leaves this one as it was.
 */
export const saveQuoteRequestSchema = z.object({
  document: quoteDocumentSchema,
  mode: z.enum(['update', 'newVersion']),
  /** The revision the edits started from; a save over a newer one is refused. */
  baseRevision: z.number().int().min(1),
})
export type SaveQuoteRequest = z.infer<typeof saveQuoteRequestSchema>

/** PATCH /api/sales-quotes/:id/versions/:versionId/status */
export const setQuoteStatusRequestSchema = z.object({ status: quoteStatusSchema })
export type SetQuoteStatusRequest = z.infer<typeof setQuoteStatusRequestSchema>

/** POST /api/sales-quotes/price-lines — the catalog €/pz of lines, as they would be saved. */
export const priceLinesRequestSchema = z.object({
  lines: z
    .array(
      z.object({
        /** Echoed back, to match each result to its row. */
        key: z.string().min(1).max(64),
        productFamilyId: z.string().uuid(),
        productLineId: z.string().uuid(),
        widthMm: z.number().finite().positive().nullable(),
        heightMm: z.number().finite().positive().nullable(),
        options: z
          .array(
            z.object({
              characteristicId: z.string().uuid(),
              subCharacteristicId: z.string().uuid(),
              manualPrice: z.number().finite().nonnegative().max(100_000_000).nullable().optional(),
            }),
          )
          .max(100),
      }),
    )
    .min(1)
    .max(500),
})
export type PriceLinesRequest = z.infer<typeof priceLinesRequestSchema>

export const pricedLineSchema = z.discriminatedUnion('ok', [
  z.object({
    key: z.string(),
    ok: z.literal(true),
    /** €/pz: the line and its options, after the discount and markup they are priced at. */
    unitPrice: z.number(),
    /** Per unit: the line's plus each option's. */
    installationHours: z.number(),
    unit: z.string(),
    minApplied: z.boolean(),
    /** How `unitPrice` adds up, per piece: the line's own price and what each option adds (typed in by hand or not). */
    breakdown: z.object({
      line: z.number(),
      options: z.array(z.object({ subCharacteristicId: z.string(), price: z.number(), manual: z.boolean() })),
    }),
  }),
  z.object({ key: z.string(), ok: z.literal(false), error: z.string() }),
])
export type PricedLine = z.infer<typeof pricedLineSchema>

export const priceLinesResponseSchema = z.object({ lines: z.array(pricedLineSchema) })
export type PriceLinesResponse = z.infer<typeof priceLinesResponseSchema>

/** What one save changed, for the history ("Riga P02: Q.tà 2 → 3"). */
export const quoteChangeSchema = z.object({
  kind: z.enum([
    'header',
    'intro',
    'family_added',
    'family_removed',
    'family_changed',
    'families_reordered',
    'line_added',
    'line_removed',
    'line_changed',
    'lines_reordered',
    'closing',
    'print_settings',
  ]),
  family: z.string().optional(),
  line: z.string().optional(),
  field: z.string().optional(),
  from: z.union([z.string(), z.number(), z.boolean(), z.null()]).optional(),
  to: z.union([z.string(), z.number(), z.boolean(), z.null()]).optional(),
})
export type QuoteChange = z.infer<typeof quoteChangeSchema>

/** One save of a version, newest first. */
export const quoteRevisionSchema = z.object({
  revision: z.number().int(),
  savedAt: z.string().datetime(),
  savedBy: quoteUserRefSchema,
  totalPrice: z.string(),
  /** Empty for a new quote's first revision; for a new version's first revision, the changes from the version it was made from. */
  changes: z.array(quoteChangeSchema),
  /** For a version's first revision: the version it was created from, if any. */
  fromVersion: z.number().int().nullable(),
  /** And which alternative of that version. */
  fromAlternative: z.number().int().nullable(),
})
export type QuoteRevision = z.infer<typeof quoteRevisionSchema>

export const quoteRevisionsResponseSchema = z.object({ revisions: z.array(quoteRevisionSchema) })
export type QuoteRevisionsResponse = z.infer<typeof quoteRevisionsResponseSchema>

/** GET /api/sales-quotes/:id/versions/:versionId/revisions/:revision — one past save, to look at. */
export const quoteRevisionDetailSchema = quoteRevisionSchema.extend({ document: quoteDocumentSchema })
export type QuoteRevisionDetail = z.infer<typeof quoteRevisionDetailSchema>

/** One uploaded product-family picture included in the printed quote. */
export const quotePrintFamilyImageSchema = z.object({
  productFamilyId: z.string().uuid(),
  id: z.string().uuid(),
  title: z.string().nullable(),
  sortOrder: z.number().int(),
})
export type QuotePrintFamilyImage = z.infer<typeof quotePrintFamilyImageSchema>

/** GET /api/sales-quotes/:id/print(?version=n) — everything the printed quote shows. */
export const quotePrintDataSchema = z.object({
  quote: quoteSummarySchema,
  version: quoteVersionSchema,
  company: companyProfileSchema,
  /** The branch heading the pages: the one chosen in the print settings, else the company's first. */
  businessUnit: businessUnitSchema.nullable(),
  salesContact: salesContactSchema.nullable(),
  /** Pictures of the catalog families on this quote. Empty slots are left out. `sortOrder` 0–2 print with the family; the rest at the end. */
  familyImages: z.array(quotePrintFamilyImageSchema),
  /** Product code and brand of the catalog families on this quote, for the specifications table. */
  familyCodes: z.array(z.object({ productFamilyId: z.string().uuid(), technicalName: z.string().nullable(), brand: z.string().nullable() })),
})
export type QuotePrintData = z.infer<typeof quotePrintDataSchema>
