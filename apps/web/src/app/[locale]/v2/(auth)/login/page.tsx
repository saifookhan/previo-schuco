import { Suspense } from 'react'

import { V2Login } from '@/components/v2/auth/v2-login'

/** Sign in, in the client's design. */
const V2LoginPage = () => (
  <Suspense>
    <V2Login />
  </Suspense>
)

export default V2LoginPage
