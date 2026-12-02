import { V2QuotesList } from '@/components/v2/v2-quotes-list'
import { fetchFromApiResult } from '@/lib/api/server-client'
import type { QuoteSummary } from '@schuco/contracts'

/** The company's quotes, archived ones included: the list splits them into its All / Favorites / Archived tabs. */
const V2QuotesPage = async () => {
  const result = await fetchFromApiResult<{ quotes: QuoteSummary[] }>('/api/sales-quotes?includeArchived=1')
  return <V2QuotesList quotes={result.data?.quotes ?? []} loadFailed={result.status === 'error'} />
}

export default V2QuotesPage
