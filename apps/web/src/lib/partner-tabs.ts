import type { PartnerDto, PartnersResponse } from '@schuco/contracts'

/** What the pages show when /api/partners can't be loaded. */
export const EMPTY_PARTNERS: PartnersResponse = { tabs: { clients: false, suppliers: false }, companies: [] }

export type PartnerTabKey = 'clients' | 'suppliers'

/**
 * The tabs of the Partners page, each with its companies. A company that no longer fits either side (its kind
 * changed) still comes with its connection or request, so it can be removed: it is listed under the first tab.
 */
export const partnerTabs = (data: PartnersResponse): { key: PartnerTabKey; list: PartnerDto[] }[] => {
  const orphans = data.companies.filter((company) => !company.isClient && !company.isSupplier)
  const orphanTab = data.tabs.clients || !data.tabs.suppliers ? 'clients' : 'suppliers'
  return [
    { key: 'clients' as const, list: data.companies.filter((company) => company.isClient) },
    { key: 'suppliers' as const, list: data.companies.filter((company) => company.isSupplier) },
  ]
    .map((tab) => (tab.key === orphanTab ? { ...tab, list: [...tab.list, ...orphans] } : tab))
    .filter((tab) => data.tabs[tab.key] || tab.list.length > 0)
}
