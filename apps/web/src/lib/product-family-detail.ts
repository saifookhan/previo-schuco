import type { ProductFamilyDetail } from '@/types/product-family'

/** Readable names for the ids a family's history mentions: lines, options ("Glass: Triple"), and price tables (named after their owner). */
export const productFamilyHistoryNames = ({ lines, characteristics }: Pick<ProductFamilyDetail, 'lines' | 'characteristics'>): Record<string, string> => {
  const names: Record<string, string> = {}
  for (const line of lines) names[line.id] = line.name
  const mainNames = new Map(characteristics.filter((c) => !c.parentId).map((c) => [c.id, c.name]))
  for (const c of characteristics) {
    const main = c.parentId ? mainNames.get(c.parentId) : undefined
    if (!c.parentId) names[c.id] = c.name
    else if (main !== undefined) names[c.id] = `${main}: ${c.name}`
  }
  for (const item of [...lines, ...characteristics]) {
    if (item.pricingMatrixId) names[item.pricingMatrixId] = names[item.id] ?? item.name
  }
  return names
}

/** Where a new version's dates can start: after the last version's end, when every version of the chain ends. */
export const lastValidToOf = (chain: { priceValidTo: string | null }[]): string | null =>
  chain.every((v) => v.priceValidTo) ? chain.reduce<string | null>((last, v) => (last && last > v.priceValidTo! ? last : v.priceValidTo), null) : null
