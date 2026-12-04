import {
  lineMarkedUpUnitPrice,
  lineNetUnitPrice,
  lineTotal,
  lineTotalM2,
  preferredVariant,
  quoteTotal,
  type QuoteSummary,
  type QuoteVersion,
} from '@schuco/contracts'

import { buildWorkbook, type Cell, type SheetSpec } from './workbook'

const money = (value: number): number => Math.round(value * 100) / 100
const day = (value: string | null): string => (value ? value.slice(0, 10) : '')
const variantName = (variant: { version: number; alternative: number }): string => `V${variant.version}A${variant.alternative}`
const plain = (html: string): string => html.replace(/<br\s*\/?>|<\/p>|<\/li>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim()

/**
 * One quote as one workbook with everything in it: the header and status, every variant (V×A) with its total,
 * every line of every variant with its options and prices, and the closing (payments, activities, texts).
 * `versions` are the full variants, oldest first.
 */
export const buildQuoteWorkbook = (quote: QuoteSummary, versions: QuoteVersion[]): Buffer => {
  const preferred = preferredVariant(versions)
  const latest = preferred ?? versions[versions.length - 1]
  const header = latest?.document.header

  const quoteSheet: SheetSpec = {
    name: 'Quote',
    columns: ['Field', 'Value'],
    widths: [24, 70],
    rows: [
      ['Reference', quote.reference],
      ['Status', quote.status],
      ['Customer', header?.customerName ?? quote.customerName],
      ['Fiscal code', header?.customerFiscalCode],
      ['Address', header?.customerAddress],
      ['City', header?.customerCity],
      ['Project location', header?.projectLocation ?? quote.projectLocation],
      ['Quote date', header?.quoteDate],
      ['Notes', header?.notes],
      ['Preferred variant', preferred ? variantName(preferred) : ''],
      ['Total (VAT excluded)', preferred ? money(quoteTotal(preferred.document)) : Number(quote.totalPrice)],
      ['Variants', versions.length],
      ['Archived', quote.archivedAt ? day(quote.archivedAt) : 'No'],
      ['Created', day(quote.createdAt)],
      ['Updated', day(quote.updatedAt)],
    ],
  }

  const variantsSheet: SheetSpec = {
    name: 'Variants',
    columns: ['Variant', 'Label', 'Status', 'Preferred', 'Favorite', 'Total', 'Revision', 'Created by', 'Updated by', 'Created', 'Updated', 'Sent'],
    rows: versions.map((variant) => [
      variantName(variant),
      variant.label,
      variant.status,
      variant.id === preferred?.id ? 'Yes' : '',
      variant.isFavorite ? 'Yes' : '',
      money(quoteTotal(variant.document)),
      variant.revision,
      variant.createdBy?.name ?? '',
      variant.updatedBy?.name ?? '',
      day(variant.createdAt),
      day(variant.updatedAt),
      day(variant.sentAt),
    ]),
  }

  const linesSheet: SheetSpec = {
    name: 'Lines',
    columns: [
      'Variant', 'Family', 'Category', 'Pos', 'Product', 'Options', 'Qty', 'Unit', 'Width mm', 'Height mm', 'm²', '€/pc',
      'Markup %', 'With markup', 'Discount %', 'Net €/pc', 'VAT', 'Install h', 'Total €', 'Price', 'Alternative',
    ],
    rows: versions.flatMap((variant) =>
      variant.document.families.flatMap((family) =>
        family.lines.map((line): Cell[] => [
          variantName(variant),
          family.name,
          family.category,
          line.code,
          line.name,
          line.options.map((option) => `${option.name}: ${option.value}`).join('; '),
          line.quantity,
          line.unit,
          line.widthMm,
          line.heightMm,
          lineTotalM2(line) === null ? '' : money(lineTotalM2(line) as number),
          money(line.unitPrice),
          line.extraMarkupPct,
          money(lineMarkedUpUnitPrice(line)),
          line.discountPct,
          money(lineNetUnitPrice(line)),
          line.vatRate,
          line.installationHours,
          money(lineTotal(line)),
          line.priceMode === 'manual' ? 'Manual' : 'Catalog',
          family.isAlternative || line.isAlternative ? 'Yes' : '',
        ]),
      ),
    ),
  }

  const closingSheet: SheetSpec = {
    name: 'Closing',
    columns: ['Variant', 'Section', 'Description', 'Value'],
    widths: [10, 16, 70, 14],
    rows: versions.flatMap((variant) => [
      ...variant.document.intro.map((module): Cell[] => [variantName(variant), 'Introduction', plain(module.html), '']),
      ...variant.document.closing.flatMap((block): Cell[][] => {
        if (block.type === 'payments') return block.rows.map((row): Cell[] => [variantName(variant), 'Payment', row.description, `${row.pct}%`])
        if (block.type === 'activities') return block.rows.map((row): Cell[] => [variantName(variant), 'Activity', row.description, row.included ? 'Included' : 'Not included'])
        if (block.type === 'text') return [[variantName(variant), 'Text', plain(block.html), '']]
        return []
      }),
    ]),
  }

  return buildWorkbook([quoteSheet, variantsSheet, linesSheet, closingSheet])
}
