import { redirect } from 'next/navigation'

import { getMe } from '@/lib/auth/require-page-access'

/**
 * The admin portal in the client's design: super-admin only, guarded like the current one (`/admin` layout).
 * Unlike the app's pages, a failed /api/me never lets the portal render.
 */
const V2AdminLayout = async ({ children }: { children: React.ReactNode }) => {
  const me = await getMe()
  if (me.status !== 'ok') redirect('/login?next=/v2/admin/dashboard')
  if (me.data.user.role.id !== 'super-admin') redirect('/v2/dashboard')
  return children
}

export default V2AdminLayout
