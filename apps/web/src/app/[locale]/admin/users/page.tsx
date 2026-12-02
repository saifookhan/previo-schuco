import { AlertTriangle } from 'lucide-react'
import { getTranslations } from 'next-intl/server'

import { AdminUserInviteButton } from '@/components/admin-user-invite-button'
import { AdminUsersDirectory } from '@/components/admin-users-directory'
import { LoadingRegion, LoadingRegionProvider } from '@/components/ui/loading-region'
import { fetchFromApiResult } from '@/lib/api/server-client'
import { PendingApprovalsCard } from '@/components/pending-approvals-card'
import type { AdminUsersListResponse, CompaniesListResponse, GrantableRolesResponse } from '@schuco/contracts'

/**
 * Super-admin users table: add a user into any company, list everyone,
 * and approve or reject company-admin invite requests.
 */
const AdminUsersPage = async () => {
  const t = await getTranslations('adminUsers')
  const [result, pendingResult, companiesResult, rolesResult] = await Promise.all([
    fetchFromApiResult<AdminUsersListResponse>('/api/admin/users'),
    fetchFromApiResult<AdminUsersListResponse>('/api/admin/users/pending'),
    fetchFromApiResult<CompaniesListResponse>('/api/admin/companies'),
    fetchFromApiResult<GrantableRolesResponse>('/api/roles'),
  ])
  const users = result.data?.users ?? []
  const pending = pendingResult.data?.users ?? []
  const loadFailed = result.status === 'error'
  const companies = (companiesResult.data?.companies ?? [])
    .filter((company) => company.isActive)
    .map((company) => ({ id: company.id, name: company.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const roles = (rolesResult.data?.roles ?? []).map((role) => ({ id: role.id, name: role.name }))
  const optionsFailed = companiesResult.status !== 'ok' || rolesResult.status !== 'ok'

  return (
    <div className="p-6 md:p-8">
      <LoadingRegionProvider>
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">{t('title')}</h1>
            <p className="mt-1 text-sm text-slate-400">{t('subtitle')}</p>
          </div>
          <AdminUserInviteButton companies={companies} roles={roles} optionsFailed={optionsFailed} />
        </div>

        <PendingApprovalsCard pending={pending} />

        {loadFailed ? (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-red-900 bg-red-950/50 px-4 py-3 text-sm text-red-300">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            {t('errorLoading')}
          </div>
        ) : null}

        <LoadingRegion tone="dark">
          <AdminUsersDirectory users={users} />
        </LoadingRegion>
      </LoadingRegionProvider>
    </div>
  )
}

export default AdminUsersPage
