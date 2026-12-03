import { V2AdminCompanies } from '@/components/v2/admin/v2-admin-companies'
import { fetchFromApiResult } from '@/lib/api/server-client'
import type { CompaniesListResponse } from '@schuco/contracts'

/** Admin → Companies in the client's design. */
const V2AdminCompaniesPage = async () => {
  const companies = await fetchFromApiResult<CompaniesListResponse>('/api/admin/companies')
  return <V2AdminCompanies companies={companies.data?.companies ?? []} loadFailed={companies.status !== 'ok'} />
}

export default V2AdminCompaniesPage
