import { V2AdminDashboard } from '@/components/v2/admin/v2-admin-dashboard'
import { fetchFromApiResult } from '@/lib/api/server-client'
import type { AdminUsersListResponse } from '@schuco/contracts'

/** The admin dashboard in the client's design: platform-wide user numbers, invites waiting for approval, newest users. */
const V2AdminDashboardPage = async () => {
  const users = await fetchFromApiResult<AdminUsersListResponse>('/api/admin/users')
  return <V2AdminDashboard users={users.data?.users ?? []} loadFailed={users.status !== 'ok'} />
}

export default V2AdminDashboardPage
