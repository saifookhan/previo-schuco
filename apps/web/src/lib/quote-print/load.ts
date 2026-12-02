import { cache } from 'react'

import { fetchFromApiResult } from '@/lib/api/server-client'
import type { QuotePrintData } from '@schuco/contracts'

export interface PrintSearchParams {
  version?: string
  alternative?: string
  unsaved?: string
}

const versionQueryOf = ({ version, alternative }: PrintSearchParams) => {
  const query = new URLSearchParams()
  if (version && /^\d+$/.test(version)) query.set('version', version)
  if (alternative && /^\d+$/.test(alternative)) query.set('alternative', alternative)
  return query.size > 0 ? `?${query.toString()}` : ''
}

/** Fetched once per request for both a print page and its title. */
const loadByQuery = cache((id: string, versionQuery: string) => fetchFromApiResult<QuotePrintData>(`/api/sales-quotes/${id}/print${versionQuery}`))

/** Everything one variant's printed quote shows (`?version=N&alternative=M`, else the current one). */
export const loadPrintData = (id: string, searchParams: PrintSearchParams) => loadByQuery(id, versionQueryOf(searchParams))

/** The page title, which is the file name the browser suggests when saving as PDF. */
export const printPageMetadata = async ({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<PrintSearchParams> }) => {
  const [{ id }, query] = await Promise.all([params, searchParams])
  const result = await loadPrintData(id, query)
  if (!result.data) return { title: undefined }
  const { quote, version } = result.data
  return { title: `${quote.reference} V${version.version}A${version.alternative} — ${version.document.header.customerName}` }
}
