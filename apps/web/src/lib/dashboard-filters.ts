import type { DashboardPeriod } from '@schuco/contracts'

export type DashboardSearchParams = Record<string, string | string[] | undefined>

export interface DashboardFilters {
  period: DashboardPeriod
  includeTest: boolean
  salespersonId: string | null
}

const first = (value: string | string[] | undefined): string | undefined => (Array.isArray(value) ? value[0] : value)

const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

/** The dashboard's filters from its URL; an unknown period falls back to the page's default. */
export const parseDashboardFilters = (params: DashboardSearchParams, defaultPeriod: DashboardPeriod): DashboardFilters => {
  const period = first(params.period)
  const salespersonId = first(params.salespersonId)
  return {
    period: period === 'week' || period === 'month' || period === 'year' ? period : defaultPeriod,
    includeTest: first(params.includeTest) === '1',
    salespersonId: salespersonId && isUuid(salespersonId) ? salespersonId : null,
  }
}
