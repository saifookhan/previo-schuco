import { V2FamiliesList } from '@/components/v2/v2-families-list'
import { fetchFromApi, fetchFromApiResult } from '@/lib/api/server-client'
import type { ProductFamilySummary } from '@/types/product-family'
import {
  distinctProductFamilyValues,
  filterProductFamilies,
  parseProductFamilyFilters,
  priceValidityToday,
  type MeResponse,
} from '@schuco/contracts'

/** The design's product families list: own and shared tabs, filtered and sorted from the URL like the current page. */
const V2ProductFamiliesPage = async ({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) => {
  const params = await searchParams
  const tab = params.tab === 'shared' ? 'shared' : 'own'
  const filters = parseProductFamilyFilters(params, tab)
  const [result, me] = await Promise.all([
    fetchFromApiResult<{ families: ProductFamilySummary[] }>(`/api/product-families?includeCounts=1${filters.archived ? '&includeArchived=1' : ''}`),
    fetchFromApi<MeResponse>('/api/me'),
  ])
  const myCompanyId = me?.user?.company.id
  // Without knowing the caller's company the own/shared split would be wrong, so treat it as a failed load.
  const all = myCompanyId ? (result.data?.families ?? []) : []
  const own = all.filter((family) => family.supplierCompanyId === myCompanyId)
  const shared = all.filter((family) => family.supplierCompanyId !== myCompanyId)
  const tabFamilies = tab === 'shared' ? shared : own
  const today = priceValidityToday()

  return (
    <V2FamiliesList
      tab={tab}
      counts={{ own: own.length, shared: shared.length }}
      families={filterProductFamilies(tabFamilies, filters, today)}
      total={tabFamilies.length}
      filters={filters}
      categories={distinctProductFamilyValues(tabFamilies, 'category')}
      brands={distinctProductFamilyValues(tabFamilies, 'brand')}
      owners={tab === 'shared' ? distinctProductFamilyValues(tabFamilies, 'ownerCompanyName') : []}
      today={today}
      loadFailed={result.status === 'error' || !myCompanyId}
    />
  )
}

export default V2ProductFamiliesPage
