import { Suspense } from 'react'

import { V2SetPassword } from '@/components/v2/auth/v2-set-password'

/** Accept an invite or reset the password (the emailed link's ?token=), in the client's design. */
const V2SetPasswordPage = () => (
  <Suspense>
    <V2SetPassword />
  </Suspense>
)

export default V2SetPasswordPage
