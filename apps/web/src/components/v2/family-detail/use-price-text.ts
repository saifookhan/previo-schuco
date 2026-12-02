'use client'

import { useFormatter, useTranslations } from 'next-intl'

import type { Characteristic, PricingMatrix, ProductLine } from '@/types/product-family'
import { CUSTOM_PRICE_LIST_TYPE, priceListTypeForFormula } from '@schuco/contracts'

import { useEuro } from '../format'

/** What each known price type is called on the design, and the unit its value is per. */
const PRICE_TYPES: Record<string, { key: string; unit: string }> = {
  'Valore_Fisso [€/Pz]': { key: 'piece', unit: '' },
  'Perimetro x [€/m]': { key: 'perimeter', unit: ' / m' },
  'Base x [€/m]': { key: 'width', unit: ' / m' },
  'Altezza x [€/m]': { key: 'height', unit: ' / m' },
  'Superficie x [€/m2]': { key: 'area', unit: ' / m²' },
  '2xAltezza x [€/m]': { key: 'twoHeights', unit: ' / m' },
  'Base+2xAltezza x [€/m]': { key: 'widthTwoHeights', unit: ' / m' },
  'Ore di posa x [€/h]': { key: 'labour', unit: ' / h' },
  '% sul valore base del prodotto': { key: 'percent', unit: '' },
}

/** Formulas older (v1) workbooks were imported with, by the price type they stand for. */
const V1_FORMULAS: Record<string, string> = {
  '(B*2/1000) * valore': '2xAltezza x [€/m]',
}

/** A line or option that prices with a table, named as the design writes it ("Glass: Triple" for an option). */
export interface PriceTableUser {
  item: ProductLine | Characteristic
  name: string
}

/** A price table, numbered T1, T2… and named after the first line or option that uses it; `users` lists them all. */
export interface PriceTable {
  matrix: PricingMatrix
  number: number
  name: string
  users: PriceTableUser[]
}

const lowest = (matrix: PricingMatrix): number | null => {
  const prices = matrix.matrix.flat().filter((cell): cell is number => cell !== null && Number.isFinite(cell))
  return prices.length > 0 ? Math.min(...prices) : null
}

/**
 * Prices as the design writes them: "Table T1 · W×H" / "from € 3,180.00" for a line, "+ € 140.00 / m² · min € 40.00 ·
 * −5% / ×110% · 0.2 h" for an option. Price tables are numbered T1, T2… in the order lines and then options use them.
 */
export const usePriceText = ({ lines, characteristics, matrices }: { lines: ProductLine[]; characteristics: Characteristic[]; matrices: PricingMatrix[] }) => {
  const t = useTranslations('v2.family.price')
  const format = useFormatter()
  const euro = useEuro()
  const pct = (value: string | number) => `${format.number(Number(value), { maximumFractionDigits: 2 })}%`
  const matrixById = new Map(matrices.map((matrix) => [matrix.id, matrix]))
  const mainName = new Map(characteristics.filter((item) => !item.parentId).map((item) => [item.id, item.name]))
  const tableNumber = new Map<string, number>()
  const tables: PriceTable[] = []
  for (const item of [...lines, ...characteristics]) {
    const matrix = item.pricingMatrixId ? matrixById.get(item.pricingMatrixId) : undefined
    if (!matrix) continue
    const parent = 'parentId' in item && item.parentId ? mainName.get(item.parentId) : undefined
    const user = { item, name: parent ? `${parent}: ${item.name}` : item.name }
    const known = tables.find((table) => table.matrix.id === matrix.id)
    if (known) {
      known.users.push(user)
      continue
    }
    tableNumber.set(matrix.id, tableNumber.size + 1)
    tables.push({ matrix, number: tableNumber.size, name: user.name, users: [user] })
  }
  const tableOf = (item: ProductLine | Characteristic) => (item.pricingMatrixId ? (tableNumber.get(item.pricingMatrixId) ?? null) : null)
  // No formula is a fixed price per piece, as quotes price it.
  const typeOf = (formula: string | null) => {
    if (!formula) return PRICE_TYPES['Valore_Fisso [€/Pz]']!
    const type = V1_FORMULAS[formula] ?? priceListTypeForFormula(formula)
    return type === CUSTOM_PRICE_LIST_TYPE ? null : (PRICE_TYPES[type] ?? null)
  }

  /** The line's kind of price, and its price (the lowest in its table). */
  const line = (item: ProductLine): { kind: string; amount: string } => {
    const table = tableOf(item)
    if (table !== null) {
      const from = lowest(matrixById.get(item.pricingMatrixId!)!)
      return { kind: t('table', { n: table }), amount: from === null ? '—' : t('from', { price: euro(from) }) }
    }
    const type = typeOf(item.formula)
    if (!type) return { kind: t('formula'), amount: item.formula }
    if (type.key === 'percent') return { kind: t('percent'), amount: pct(item.value) }
    return { kind: t(type.key), amount: `${euro(item.value)}${type.unit}` }
  }

  /** The option's price and its own terms, joined with " · ". */
  const option = (item: Characteristic): string => {
    const table = tableOf(item)
    const type = typeOf(item.formula)
    const price =
      table !== null
        ? t('optionTable', { n: table })
        : !type
          ? (item.formula ?? '')
          : Number(item.value ?? 0) === 0
            ? t('included')
            : type.key === 'percent'
              ? `+ ${pct(item.value ?? 0)}`
              : `+ ${euro(item.value ?? 0)}${type.unit}`
    const discount = Number(item.discountPct ?? 0)
    const markup = Number(item.markupPct ?? 100)
    return [
      price,
      item.minValue != null ? t('min', { price: euro(item.minValue) }) : null,
      item.discountPct != null && item.markupPct != null && (discount !== 0 || markup !== 100) ? `−${pct(discount)} / ×${pct(markup)}` : null,
      Number(item.installationHoursPerUnit ?? 0) > 0 ? t('hours', { hours: format.number(Number(item.installationHoursPerUnit), { maximumFractionDigits: 2 }) }) : null,
    ]
      .filter(Boolean)
      .join(' · ')
  }

  return { line, option, tables }
}
