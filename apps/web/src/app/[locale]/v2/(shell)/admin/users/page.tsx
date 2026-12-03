import { V2AdminUsers } from '@/components/v2/admin/v2-admin-users'
import { fetchFromApiResult } from '@/lib/api/server-client'
import type { AdminUsersListResponse, CompaniesListResponse, GrantableRolesResponse } from '@schuco/contracts'

/** Admin → Users in the client's design. `?tab=pending` opens the invites waiting for approval. */
const V2AdminUsersPage = async () => {
  const [users, companies, roles] = await Promise.all([
    fetchFromApiResult<AdminUsersListResponse>('/api/admin/users'),
    fetchFromApiResult<CompaniesListResponse>('/api/admin/companies'),
    fetchFromApiResult<GrantableRolesResponse>('/api/roles'),
  ])
  return (
    <V2AdminUsers
      users={users.data?.users ?? []}
      // Only active companies can get new users.
      companies={(companies.data?.companies ?? [])
        .filter((company) => company.isActive)
        .map((company) => ({ id: company.id, name: company.name }))
        .sort((a, b) => a.name.localeCompare(b.name))}
      roles={(roles.data?.roles ?? []).map((role) => ({ id: role.id, name: role.name }))}
      optionsFailed={companies.status !== 'ok' || roles.status !== 'ok'}
      loadFailed={users.status !== 'ok'}
    />
  )
}

export default V2AdminUsersPage
