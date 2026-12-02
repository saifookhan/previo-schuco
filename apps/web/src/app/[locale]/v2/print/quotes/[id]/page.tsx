import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { V2QuotePrint } from '@/components/v2/quote-print/v2-quote-print'
import { fetchFromApiResult } from '@/lib/api/server-client'
import { loadPrintData, printPageMetadata, type PrintSearchParams } from '@/lib/quote-print/load'
import type { CompanyProfileResponse } from '@schuco/contracts'

interface V2QuotePrintPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<PrintSearchParams>
}

/** The design's "Quote preview": one variant on A4 pages, printed or saved as PDF by the browser. */
const V2QuotePrintPage = async ({ params, searchParams }: V2QuotePrintPageProps) => {
  const { id } = await params
  const query = await searchParams
  const { unsaved } = query
  const t = await getTranslations('quotePrint')
  // The profile's branches and contacts: the print settings can switch to another one than the saved payload's.
  const [printResult, profileResult] = await Promise.all([
    loadPrintData(id, query),
    fetchFromApiResult<CompanyProfileResponse>('/api/company/profile'),
  ])

  if (printResult.status !== 'ok') {
    if (printResult.status === 'not_found') notFound()
    return (
      <div className="page">
        <div className="al er">
          <div className="t">{t('errorLoading')}</div>
        </div>
      </div>
    )
  }

  return (
    <V2QuotePrint
      data={printResult.data}
      businessUnits={profileResult.data?.businessUnits ?? []}
      salesContacts={profileResult.data?.salesContacts ?? []}
      unsaved={unsaved === '1'}
    />
  )
}

export const generateMetadata = printPageMetadata

export default V2QuotePrintPage
