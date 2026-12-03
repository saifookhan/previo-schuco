import { Suspense } from 'react'

import { V2Partners } from '@/components/v2/partners/v2-partners'
import { fetchFromApiResult } from '@/lib/api/server-client'
import { EMPTY_PARTNERS } from '@/lib/partner-tabs'
import type { PartnersResponse } from '@schuco/contracts'

/** Partners in the client's design: the companies mine can connect with, and the requests between us. */
const V2PartnersPage = async () => {
  const result = await fetchFromApiResult<PartnersResponse>('/api/partners')
  const data = result.data ?? EMPTY_PARTNERS
  return (
    <Suspense>
      <V2Partners data={data} loadFailed={result.status === 'error'} />
    </Suspense>
  )
}

export default V2PartnersPage
