import { aliasedTable, and, asc, desc, eq, getTableColumns, ilike, inArray, isNull, ne, or, sql, type SQL } from 'drizzle-orm'

import type { DbLike } from '../client'
import { quoteActivityTemplates, quoteRevisions, quoteTextTemplates, quoteVersions, quotes, users } from '../schema'

export type QuoteRow = typeof quotes.$inferSelect
export type QuoteStatusValue = QuoteRow['status']

export interface InsertQuoteInput {
  supplierCompanyId: string
  createdByUserId: string | null
  reference: string
  customerName: string
  projectLocation: string | null
  totalPrice: string
}

export const insertQuote = async (db: DbLike, input: InsertQuoteInput): Promise<string> => {
  const [row] = await db.insert(quotes).values(input).returning({ id: quotes.id })
  return row.id
}

export interface ListQuotesFilter {
  /** Case-insensitive match on reference, customer or project. */
  q?: string
  status?: QuoteStatusValue
  /** When false (the default), archived quotes are left out. */
  includeArchived?: boolean
}

const likePattern = (value: string) => `%${value.replace(/[\\%_]/g, (char) => `\\${char}`)}%`

/**
 * Lists quotes for `companyId`, most recent first. Explicit filter, not
 * RLS alone — `app_is_super_admin()` makes `quotes_tenant`'s
 * `supplier_company_id = app_current_company_id()` a no-op for a
 * super-admin, including one acting as a specific tenant via
 * `X-Tenant-Id` (ADR 0006 / 0008; same reasoning as `listUsers`).
 */
export const listQuotes = (db: DbLike, companyId: string, filter: ListQuotesFilter = {}): Promise<QuoteRow[]> => {
  const conditions: SQL[] = [eq(quotes.supplierCompanyId, companyId)]
  if (!filter.includeArchived) conditions.push(isNull(quotes.archivedAt))
  if (filter.status) conditions.push(eq(quotes.status, filter.status))
  const q = filter.q?.trim()
  if (q) {
    const pattern = likePattern(q)
    const textMatch = or(ilike(quotes.reference, pattern), ilike(quotes.customerName, pattern), ilike(quotes.projectLocation, pattern))
    if (textMatch) conditions.push(textMatch)
  }
  return db
    .select()
    .from(quotes)
    .where(and(...conditions))
    .orderBy(desc(quotes.createdAt))
}

/** Archives or restores a quote. Returns false when the row isn't visible. */
export const setQuoteArchivedAt = async (db: DbLike, quoteId: string, archivedAt: Date | null): Promise<boolean> => {
  const rows = await db
    .update(quotes)
    .set({ archivedAt, updatedAt: new Date() })
    .where(eq(quotes.id, quoteId))
    .returning({ id: quotes.id })
  return rows.length > 0
}

/**
 * The quotes list, with the latest version's `sent_at`. Same company filter and
 * newest-first order as {@link listQuotes}.
 */
export const listQuoteSummaries = (
  db: DbLike,
  companyId: string,
): Promise<Array<QuoteRow & { sentAt: Date | null }>> =>
  db
    .select({
      ...getTableColumns(quotes),
      sentAt: quoteVersions.sentAt,
    })
    .from(quotes)
    .leftJoin(
      quoteVersions,
      and(
        eq(quoteVersions.quoteId, quotes.id),
        eq(quoteVersions.version, quotes.latestVersion),
        // Several alternatives can share the latest version. The list keeps one row: the highest A.
        sql`${quoteVersions.alternative} = (
          SELECT MAX(qv.alternative) FROM quote_versions qv
          WHERE qv.quote_id = ${quotes.id} AND qv.version = ${quotes.latestVersion}
        )`,
      ),
    )
    .where(eq(quotes.supplierCompanyId, companyId))
    .orderBy(desc(quotes.createdAt))

/** One quote (RLS-scoped), or null. */
export const getQuoteRow = async (db: DbLike, quoteId: string): Promise<QuoteRow | null> => {
  const [row] = await db.select().from(quotes).where(eq(quotes.id, quoteId))
  return row ?? null
}

/** Whether the quote exists and is visible to the caller (RLS). */
export const quoteExists = async (db: DbLike, quoteId: string): Promise<boolean> =>
  (await getQuoteRow(db, quoteId)) !== null

/** Locks the quote row until the transaction ends, so two saves of it (e.g. two new versions) run one after the other. */
export const lockQuote = async (db: DbLike, quoteId: string): Promise<QuoteRow | null> => {
  const [row] = await db.select().from(quotes).where(eq(quotes.id, quoteId)).for('update')
  return row ?? null
}

/** Mirrors the latest version onto the quote, for the list. */
export const updateQuoteSummary = async (
  db: DbLike,
  quoteId: string,
  input: Pick<QuoteRow, 'status' | 'customerName' | 'projectLocation' | 'totalPrice' | 'latestVersion'>,
): Promise<void> => {
  await db
    .update(quotes)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(quotes.id, quoteId))
}

export type QuoteVersionRow = typeof quoteVersions.$inferSelect

export interface QuoteVersionWithUsers extends QuoteVersionRow {
  createdByName: string | null
  updatedByName: string | null
}

const createdByUser = aliasedTable(users, 'created_by_user')
const updatedByUser = aliasedTable(users, 'updated_by_user')

export type QuoteVariantListRow = Pick<
  QuoteVersionRow,
  'id' | 'quoteId' | 'version' | 'alternative' | 'label' | 'isFinal' | 'isFavorite' | 'status' | 'totalPrice' | 'updatedAt'
>

/** A quote's versions and alternatives, oldest first (without their documents). */
export const listQuoteVersions = (db: DbLike, quoteId: string): Promise<QuoteVariantListRow[]> =>
  db
    .select({
      id: quoteVersions.id,
      quoteId: quoteVersions.quoteId,
      version: quoteVersions.version,
      alternative: quoteVersions.alternative,
      label: quoteVersions.label,
      isFinal: quoteVersions.isFinal,
      isFavorite: quoteVersions.isFavorite,
      status: quoteVersions.status,
      totalPrice: quoteVersions.totalPrice,
      updatedAt: quoteVersions.updatedAt,
    })
    .from(quoteVersions)
    .where(eq(quoteVersions.quoteId, quoteId))
    .orderBy(asc(quoteVersions.version), asc(quoteVersions.alternative))

/** The same rows for many quotes, for the quotes list. */
export const listQuoteVariantsForQuotes = (db: DbLike, quoteIds: string[]): Promise<QuoteVariantListRow[]> =>
  quoteIds.length === 0
    ? Promise.resolve([])
    : db
        .select({
          id: quoteVersions.id,
          quoteId: quoteVersions.quoteId,
          version: quoteVersions.version,
          alternative: quoteVersions.alternative,
          label: quoteVersions.label,
          isFinal: quoteVersions.isFinal,
          isFavorite: quoteVersions.isFavorite,
          status: quoteVersions.status,
          totalPrice: quoteVersions.totalPrice,
          updatedAt: quoteVersions.updatedAt,
        })
        .from(quoteVersions)
        .where(inArray(quoteVersions.quoteId, quoteIds))
        .orderBy(asc(quoteVersions.version), asc(quoteVersions.alternative))

/** Every version row of a quote, documents included, oldest alternative first within each version. */
export const listQuoteVersionRows = (db: DbLike, quoteId: string): Promise<QuoteVersionRow[]> =>
  db
    .select()
    .from(quoteVersions)
    .where(eq(quoteVersions.quoteId, quoteId))
    .orderBy(asc(quoteVersions.version), asc(quoteVersions.alternative))

/** One variant of a quote (`V{version}A{alternative}`), with who created and last saved it; null if there is none. */
export const getQuoteVersion = async (
  db: DbLike,
  quoteId: string,
  version: number,
  alternative = 1,
): Promise<QuoteVersionWithUsers | null> => {
  const [row] = await db
    .select({ version: quoteVersions, createdByName: createdByUser.name, updatedByName: updatedByUser.name })
    .from(quoteVersions)
    .leftJoin(createdByUser, eq(createdByUser.id, quoteVersions.createdByUserId))
    .leftJoin(updatedByUser, eq(updatedByUser.id, quoteVersions.updatedByUserId))
    .where(and(eq(quoteVersions.quoteId, quoteId), eq(quoteVersions.version, version), eq(quoteVersions.alternative, alternative)))
  return row ? { ...row.version, createdByName: row.createdByName, updatedByName: row.updatedByName } : null
}

/** One version of a quote by id (scoped to the quote in the WHERE), or null. */
export const getQuoteVersionById = async (db: DbLike, quoteId: string, versionId: string): Promise<QuoteVersionRow | null> => {
  const [row] = await db
    .select()
    .from(quoteVersions)
    .where(and(eq(quoteVersions.quoteId, quoteId), eq(quoteVersions.id, versionId)))
  return row ?? null
}

export interface InsertQuoteVersionInput {
  quoteId: string
  version: number
  alternative?: number
  label?: string | null
  status: QuoteStatusValue
  document: Record<string, unknown>
  totalPrice: string
  createdByUserId: string | null
}

export const insertQuoteVersion = async (db: DbLike, input: InsertQuoteVersionInput): Promise<QuoteVersionRow> => {
  const [row] = await db
    .insert(quoteVersions)
    .values({
      ...input,
      alternative: input.alternative ?? 1,
      label: input.label ?? null,
      revision: 1,
      updatedByUserId: input.createdByUserId,
    })
    .returning()
  return row
}

/** Saves a version's document as its next revision; only when it is still at `baseRevision`. Returns false otherwise. */
export const updateQuoteVersionDocument = async (
  db: DbLike,
  versionId: string,
  baseRevision: number,
  input: { document: Record<string, unknown>; totalPrice: string; updatedByUserId: string | null },
): Promise<boolean> => {
  const rows = await db
    .update(quoteVersions)
    .set({ ...input, revision: baseRevision + 1, updatedAt: new Date() })
    .where(and(eq(quoteVersions.id, versionId), eq(quoteVersions.revision, baseRevision)))
    .returning({ id: quoteVersions.id })
  return rows.length > 0
}

export const setQuoteVersionStatus = async (
  db: DbLike,
  versionId: string,
  input: { status: QuoteStatusValue; sentAt: Date | null; updatedByUserId: string | null },
): Promise<void> => {
  await db
    .update(quoteVersions)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(quoteVersions.id, versionId))
}

/** Renames a variant. Does not change the document or its revision. */
export const setQuoteVersionLabel = async (db: DbLike, versionId: string, label: string | null): Promise<void> => {
  await db.update(quoteVersions).set({ label, updatedAt: new Date() }).where(eq(quoteVersions.id, versionId))
}

/** Changes the quote's own number. */
export const setQuoteReference = async (db: DbLike, quoteId: string, reference: string): Promise<void> => {
  await db.update(quotes).set({ reference, updatedAt: new Date() }).where(eq(quotes.id, quoteId))
}

/** Marks or clears a favorite on one variant. Other variants of the quote are left as they are. */
export const setQuoteVersionFavorite = async (db: DbLike, versionId: string, favorite: boolean): Promise<void> => {
  await db.update(quoteVersions).set({ isFavorite: favorite }).where(eq(quoteVersions.id, versionId))
}

/** Marks one variant as the quote's final offer and clears the flag on the others. */
export const setQuoteVersionFinal = async (db: DbLike, quoteId: string, versionId: string): Promise<void> => {
  await db.update(quoteVersions).set({ isFinal: false }).where(eq(quoteVersions.quoteId, quoteId))
  await db
    .update(quoteVersions)
    .set({ isFinal: true, updatedAt: new Date() })
    .where(and(eq(quoteVersions.quoteId, quoteId), eq(quoteVersions.id, versionId)))
}

export type QuoteRevisionRow = typeof quoteRevisions.$inferSelect

export const insertQuoteRevision = async (
  db: DbLike,
  input: Pick<QuoteRevisionRow, 'quoteVersionId' | 'revision' | 'document' | 'totalPrice' | 'changes' | 'fromVersion' | 'savedByUserId'> & {
    fromAlternative?: number | null
  },
): Promise<void> => {
  await db.insert(quoteRevisions).values({ ...input, fromAlternative: input.fromAlternative ?? null })
}

export type QuoteRevisionListRow = Omit<QuoteRevisionRow, 'document'> & { savedByName: string | null }

/** Every save of a version, newest first, without the documents. */
export const listQuoteRevisions = async (db: DbLike, quoteVersionId: string): Promise<QuoteRevisionListRow[]> => {
  const rows = await db
    .select({
      id: quoteRevisions.id,
      quoteVersionId: quoteRevisions.quoteVersionId,
      revision: quoteRevisions.revision,
      totalPrice: quoteRevisions.totalPrice,
      changes: quoteRevisions.changes,
      fromVersion: quoteRevisions.fromVersion,
      fromAlternative: quoteRevisions.fromAlternative,
      savedByUserId: quoteRevisions.savedByUserId,
      savedAt: quoteRevisions.savedAt,
      savedByName: users.name,
    })
    .from(quoteRevisions)
    .leftJoin(users, eq(users.id, quoteRevisions.savedByUserId))
    .where(eq(quoteRevisions.quoteVersionId, quoteVersionId))
    .orderBy(desc(quoteRevisions.revision))
  return rows
}

/** One save of a version, with its document; null if there is none. */
export const getQuoteRevision = async (
  db: DbLike,
  quoteVersionId: string,
  revision: number,
): Promise<(QuoteRevisionRow & { savedByName: string | null }) | null> => {
  const [row] = await db
    .select({ revision: quoteRevisions, savedByName: users.name })
    .from(quoteRevisions)
    .leftJoin(users, eq(users.id, quoteRevisions.savedByUserId))
    .where(and(eq(quoteRevisions.quoteVersionId, quoteVersionId), eq(quoteRevisions.revision, revision)))
  return row ? { ...row.revision, savedByName: row.savedByName } : null
}

export type QuoteTextTemplateRow = typeof quoteTextTemplates.$inferSelect
export type QuoteTextKind = QuoteTextTemplateRow['kind']

/** A company's saved texts (one kind, or all), by kind and name. Explicit company filter, as in `listQuotes`. */
export const listQuoteTextTemplates = (db: DbLike, companyId: string, kind?: QuoteTextKind): Promise<QuoteTextTemplateRow[]> =>
  db
    .select()
    .from(quoteTextTemplates)
    .where(kind ? and(eq(quoteTextTemplates.companyId, companyId), eq(quoteTextTemplates.kind, kind)) : eq(quoteTextTemplates.companyId, companyId))
    .orderBy(asc(quoteTextTemplates.kind), asc(quoteTextTemplates.name))

/** The text new quotes start with for `kind`, if the company named one. */
export const getDefaultQuoteText = async (db: DbLike, companyId: string, kind: QuoteTextKind): Promise<QuoteTextTemplateRow | null> => {
  const [row] = await db
    .select()
    .from(quoteTextTemplates)
    .where(and(eq(quoteTextTemplates.companyId, companyId), eq(quoteTextTemplates.kind, kind), eq(quoteTextTemplates.isDefault, true)))
    .limit(1)
  return row ?? null
}

/** Makes the company's other texts of `kind` non-default (call before setting a new default, in the same transaction). */
const clearDefault = (db: DbLike, companyId: string, kind: QuoteTextKind, exceptId?: string) =>
  db
    .update(quoteTextTemplates)
    .set({ isDefault: false })
    .where(
      and(
        eq(quoteTextTemplates.companyId, companyId),
        eq(quoteTextTemplates.kind, kind),
        eq(quoteTextTemplates.isDefault, true),
        exceptId ? ne(quoteTextTemplates.id, exceptId) : undefined,
      ),
    )

export const insertQuoteTextTemplate = async (
  db: DbLike,
  input: { companyId: string; name: string; html: string; kind: QuoteTextKind; isDefault: boolean },
): Promise<QuoteTextTemplateRow> => {
  if (input.isDefault) await clearDefault(db, input.companyId, input.kind)
  const [row] = await db.insert(quoteTextTemplates).values(input).returning()
  return row
}

/** Updates one of the company's saved texts (its kind stays); null if it has no such text. */
export const updateQuoteTextTemplate = async (
  db: DbLike,
  companyId: string,
  id: string,
  input: { name: string; html: string; isDefault?: boolean },
): Promise<QuoteTextTemplateRow | null> => {
  const [current] = await db
    .select({ kind: quoteTextTemplates.kind })
    .from(quoteTextTemplates)
    .where(and(eq(quoteTextTemplates.id, id), eq(quoteTextTemplates.companyId, companyId)))
  if (!current) return null
  if (input.isDefault) await clearDefault(db, companyId, current.kind, id)
  const [row] = await db
    .update(quoteTextTemplates)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(quoteTextTemplates.id, id), eq(quoteTextTemplates.companyId, companyId)))
    .returning()
  return row ?? null
}

/** Deletes one of the company's saved texts; false if it has no such text. */
export const deleteQuoteTextTemplate = async (db: DbLike, companyId: string, id: string): Promise<boolean> => {
  const rows = await db
    .delete(quoteTextTemplates)
    .where(and(eq(quoteTextTemplates.id, id), eq(quoteTextTemplates.companyId, companyId)))
    .returning({ id: quoteTextTemplates.id })
  return rows.length > 0
}

// ── Activities (Settings → Texts) ─────────────────────────────────────────────

export type QuoteActivityTemplateRow = typeof quoteActivityTemplates.$inferSelect

/** A company's activities in their order. Explicit company filter, as in `listQuotes`. */
export const listQuoteActivityTemplates = (db: DbLike, companyId: string): Promise<QuoteActivityTemplateRow[]> =>
  db.select().from(quoteActivityTemplates).where(eq(quoteActivityTemplates.companyId, companyId)).orderBy(asc(quoteActivityTemplates.sortOrder), asc(quoteActivityTemplates.createdAt))

export const insertQuoteActivityTemplate = async (
  db: DbLike,
  input: { companyId: string; description: string; included: boolean },
): Promise<QuoteActivityTemplateRow> => {
  const [last] = await db
    .select({ sortOrder: quoteActivityTemplates.sortOrder })
    .from(quoteActivityTemplates)
    .where(eq(quoteActivityTemplates.companyId, input.companyId))
    .orderBy(desc(quoteActivityTemplates.sortOrder))
    .limit(1)
  const [row] = await db
    .insert(quoteActivityTemplates)
    .values({ ...input, sortOrder: (last?.sortOrder ?? -1) + 1 })
    .returning()
  return row
}

/** Updates one of the company's activities; null if it has no such activity. */
export const updateQuoteActivityTemplate = async (
  db: DbLike,
  companyId: string,
  id: string,
  input: { description: string; included: boolean },
): Promise<QuoteActivityTemplateRow | null> => {
  const [row] = await db
    .update(quoteActivityTemplates)
    .set({ ...input, updatedAt: new Date() })
    .where(and(eq(quoteActivityTemplates.id, id), eq(quoteActivityTemplates.companyId, companyId)))
    .returning()
  return row ?? null
}

/** Deletes one of the company's activities; false if it has no such activity. */
export const deleteQuoteActivityTemplate = async (db: DbLike, companyId: string, id: string): Promise<boolean> => {
  const rows = await db
    .delete(quoteActivityTemplates)
    .where(and(eq(quoteActivityTemplates.id, id), eq(quoteActivityTemplates.companyId, companyId)))
    .returning({ id: quoteActivityTemplates.id })
  return rows.length > 0
}
