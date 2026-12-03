import { Suspense } from 'react'

import { V2Login, type DevUser } from '@/components/v2/auth/v2-login'
import { isDevLoginAllowed } from '@/lib/auth/config'
import { ACTIVE_DEMO_USER_SEEDS, DEMO_COMPANY_KIND } from '@/lib/demo-users'

/** Dynamic so the dev shortcut follows the runtime flag, not the value inlined when the bundle was built. */
export const dynamic = 'force-dynamic'

/** Sign in, in the client's design. */
const V2LoginPage = () => {
  const devUsers: DevUser[] | null = isDevLoginAllowed()
    ? ACTIVE_DEMO_USER_SEEDS.map((user) => ({
        email: user.email,
        // "company-admin · supplier"
        role: user.roleId === 'company-admin' ? `${user.roleId} · ${DEMO_COMPANY_KIND[user.companyKey]}` : user.roleId,
      }))
    : null
  return (
    <Suspense>
      <V2Login devUsers={devUsers} />
    </Suspense>
  )
}

export default V2LoginPage
