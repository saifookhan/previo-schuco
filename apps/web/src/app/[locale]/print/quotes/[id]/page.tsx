import { AlertTriangle } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { QuotePrintView } from '@/components/quote-print/quote-print-view'
import { fetchFromApiResult } from '@/lib/api/server-client'
import { loadPrintData, printPageMetadata, type PrintSearchParams } from '@/lib/quote-print/load'
import type { CompanyProfileResponse } from '@schuco/contracts'

interface QuotePrintPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<PrintSearchParams>
}

/** "Anteprima Preventivo": one version of the quote on A4 pages, printed or saved as PDF by the browser. */
const QuotePrintPage = async ({ params, searchParams }: QuotePrintPageProps) => {
  const { id } = await params
  const query = await searchParams
  const { unsaved } = query
  const t = await getTranslations('quotePrint')
  const [printResult, profileResult] = await Promise.all([
    loadPrintData(id, query),
    unsaved === '1' ? fetchFromApiResult<CompanyProfileResponse>('/api/company/profile') : Promise.resolve(null),
  ])

  if (printResult.status !== 'ok') {
    if (printResult.status === 'not_found') {
      notFound()
    }
    return (
      <div className="p-6 md:p-8">
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
          {t('errorLoading')}
        </div>
      </div>
    )
  }

  return (
    <QuotePrintView
      data={printResult.data}
      businessUnits={profileResult?.data?.businessUnits ?? []}
      salesContacts={profileResult?.data?.salesContacts ?? []}
      unsaved={unsaved === '1'}
    />
  )
}

export const generateMetadata = printPageMetadata

export default QuotePrintPage
