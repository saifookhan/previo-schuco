import { V2Users } from '@/components/v2/settings/v2-users'
import { fetchFromApiResult } from '@/lib/api/server-client'
import type { UsersListResponse } from '@schuco/contracts'

/** Settings → Users in the client's design. */
const V2UsersPage = async () => {
  const users = await fetchFromApiResult<UsersListResponse>('/api/users')
  return <V2Users users={users.data?.users ?? []} loadFailed={users.status === 'error'} />
}

export default V2UsersPage
