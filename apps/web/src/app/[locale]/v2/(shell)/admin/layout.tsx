import { redirect } from 'next/navigation'

import { getMe } from '@/lib/auth/require-page-access'

/**
 * The admin portal in the client's design: super-admin only, guarded like the current one (`/admin` layout).
 * Unlike the app's pages, a failed /api/me never lets the portal render.
 */
const V2AdminLayout = async ({ children }: { children: React.ReactNode }) => {
  const me = await getMe()
  // An unusable session is cleared on the way (middleware would send /v2/login straight back while the cookie is there).
  if (me.status === 'unauthenticated') redirect('/api/auth/logout?to=/v2/login')
  if (me.status !== 'ok') redirect('/v2/dashboard')
  if (me.data.user.role.id !== 'super-admin') redirect('/v2/dashboard')
  return children
}

export default V2AdminLayout
