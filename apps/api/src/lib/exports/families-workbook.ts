import type { ProductFamilyDetail, ProductFamilyListItem } from '@schuco/db'

import { buildWorkbook, type Cell, type SheetSpec } from './workbook'

const date = (value: Date | string | null | undefined): string => (value ? new Date(value).toISOString().slice(0, 10) : '')
const yesNo = (value: boolean): string => (value ? 'Yes' : 'No')

/** The families list as a workbook: one row per family, with what the list shows. */
export const buildFamiliesListWorkbook = (families: ProductFamilyListItem[]): Buffer =>
  buildWorkbook([
    {
      name: 'Product families',
      columns: [
        'Name', 'Technical name', 'Category', 'Brand', 'Version', 'Owner', 'Published', 'Ready for invoicing', 'With price list',
        'Price valid from', 'Price valid to', 'In library', 'Favorite', 'Product lines', 'Shared with', 'Archived', 'Updated',
      ],
      rows: families.map((family) => [
        family.name,
        family.technicalName ?? '',
        family.category ?? '',
        family.brand ?? '',
        family.version,
        family.ownerCompanyName ?? '',
        yesNo(family.isPublished),
        yesNo(family.readyForInvoicing),
        yesNo(family.hasPriceList),
        family.priceValidFrom ?? '',
        family.priceValidTo ?? '',
        yesNo(family.inLibrary),
        yesNo(family.isFavorite),
        family.productLineCount ?? '',
        family.shareCount ?? '',
        family.archivedAt ? date(family.archivedAt) : '',
        date(family.updatedAt),
      ]),
    },
  ])

/**
 * One family with everything it holds, as the sheets of its Excel import: "Product Family" (Label/Value rows),
 * the product lines, the characteristics with their options, which options each line uses, and the price tables.
 */
export const buildFamilyWorkbook = (detail: ProductFamilyDetail): Buffer => {
  const { family } = detail
  const tableNumber = new Map(detail.matrices.map((matrix, index) => [matrix.id, index + 1]))
  const table = (id: string | null): Cell => (id ? `T${tableNumber.get(id) ?? '?'}` : '')
  const lineName = new Map(detail.lines.map((line) => [line.id, line.name]))
  const characteristicName = new Map(detail.characteristics.map((item) => [item.id, item.name]))

  const familySheet: SheetSpec = {
    name: 'Product Family',
    columns: ['Label', 'Value'],
    widths: [28, 70],
    rows: [
      ['Nome_famiglia', family.name],
      ['Nome_tecnico_famiglia', family.technicalName],
      ['Categoria prodotti', family.category],
      ['Brand', family.brand],
      ['Distributore', family.distributor],
      ['Descrizione_1', family.description1],
      ['Descrizione_2', family.description2],
      ['Note', family.note],
      ['Version', family.version],
      ['Price valid from', family.priceValidFrom],
      ['Price valid to', family.priceValidTo],
      ['Published', yesNo(family.isPublished)],
      ['Ready for invoicing', yesNo(family.readyForInvoicing)],
      ['Owner', detail.ownerCompanyName],
      ...detail.images.map((image, index): Cell[] => [`Titolo_immagine_${index + 1}`, image.title]),
    ],
  }

  const linesSheet: SheetSpec = {
    name: 'Product lines',
    columns: ['Name', 'Description', 'Formula', 'Value', 'Min price', 'Unit', 'Discount %', 'Markup %', 'Install h/unit', 'Price table'],
    rows: detail.lines.map((line) => [
      line.name, line.description, line.formula, line.value, line.minValue, line.unitSymbol || line.unitName,
      line.discountPct, line.markupPct, line.installationHoursPerUnit, table(line.pricingMatrixId),
    ]),
  }

  const parents = detail.characteristics.filter((item) => item.parentId === null)
  const characteristicsSheet: SheetSpec = {
    name: 'Characteristics',
    columns: ['Characteristic', 'Option', 'Applicable', 'Formula', 'Value', 'Min price', 'Discount %', 'Markup %', 'Install h/unit', 'Price table'],
    rows: parents.flatMap((parent) => {
      const options = detail.characteristics.filter((item) => item.parentId === parent.id)
      return [
        [parent.name, '', '', '', '', '', '', '', '', ''] as Cell[],
        ...options.map((option): Cell[] => [
          parent.name, option.name, yesNo(option.isApplicable), option.formula, option.value, option.minValue,
          option.discountPct, option.markupPct, option.installationHoursPerUnit, table(option.pricingMatrixId),
        ]),
      ]
    }),
  }

  const relationsSheet: SheetSpec = {
    name: 'Relations',
    columns: ['Product line', 'Characteristic / option'],
    rows: detail.relations.map((relation) => [lineName.get(relation.productLineId) ?? '', characteristicName.get(relation.characteristicId) ?? '']),
  }

  const tablesSheet: SheetSpec = {
    name: 'Price tables',
    columns: ['Table', 'Height \\ Width'],
    rows: detail.matrices.flatMap((matrix, index): Cell[][] => [
      [`T${index + 1}`, 'mm', ...matrix.widths],
      ...matrix.heights.map((height, r): Cell[] => ['', height, ...(matrix.matrix[r] ?? [])]),
      [],
    ]),
    widths: [10, 14],
  }

  return buildWorkbook([familySheet, linesSheet, characteristicsSheet, relationsSheet, tablesSheet])
}
