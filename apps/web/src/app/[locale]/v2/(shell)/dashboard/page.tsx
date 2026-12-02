import { V2Dashboard } from '@/components/v2/v2-dashboard'
import { fetchFromApiResult } from '@/lib/api/server-client'
import { parseDashboardFilters, type DashboardSearchParams } from '@/lib/dashboard-filters'
import type { DashboardResponse } from '@schuco/contracts'

/** The design's dashboard: the same GET /api/dashboard figures as the current one, filtered by the URL. */
const V2DashboardPage = async ({ searchParams }: { searchParams: Promise<DashboardSearchParams> }) => {
  const filters = parseDashboardFilters(await searchParams, 'month')
  const query = new URLSearchParams({ period: filters.period })
  if (filters.includeTest) query.set('includeTest', '1')
  if (filters.salespersonId) query.set('salespersonId', filters.salespersonId)
  const result = await fetchFromApiResult<DashboardResponse>(`/api/dashboard?${query.toString()}`)

  // One clock for the server render and hydration: the greeting and "idle N days" read it.
  return <V2Dashboard data={result.status === 'ok' ? (result.data ?? null) : null} filters={filters} now={new Date().toISOString()} />
}

export default V2DashboardPage
