import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { V2QuoteEditor } from '@/components/v2/quote-editor/v2-quote-editor'
import { fetchFromApiResult } from '@/lib/api/server-client'
import type { ProductFamilySummary } from '@/types/product-family'
import {
  priceValidityStatus,
  priceValidityToday,
  type CompanyProfileResponse,
  type SalesQuoteDetailResponse,
  type TextTemplate,
} from '@schuco/contracts'

interface V2QuotePageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<{ version?: string; alternative?: string }>
}

/** One quote variant (`?version=N&alternative=M`) in the client's design; loads what the current editor loads. */
const V2QuotePage = async ({ params, searchParams }: V2QuotePageProps) => {
  const { id } = await params
  const { version, alternative } = await searchParams
  const t = await getTranslations('quotes')
  const query = new URLSearchParams()
  if (version && /^\d+$/.test(version)) query.set('version', version)
  if (alternative && /^\d+$/.test(alternative)) query.set('alternative', alternative)
  const versionQuery = query.size > 0 ? `?${query.toString()}` : ''
  const [quoteResult, familiesResult, profileResult, templatesResult] = await Promise.all([
    fetchFromApiResult<SalesQuoteDetailResponse>(`/api/sales-quotes/${id}${versionQuery}`),
    fetchFromApiResult<{ families: ProductFamilySummary[] }>('/api/product-families'),
    fetchFromApiResult<CompanyProfileResponse>('/api/company/profile?logos=false'),
    fetchFromApiResult<{ templates: TextTemplate[] }>('/api/company/text-templates'),
  ])

  if (quoteResult.status !== 'ok') {
    if (quoteResult.status === 'not_found') notFound()
    return (
      <div className="page">
        <div className="al er">
          <div className="t">{t('errorLoading')}</div>
        </div>
      </div>
    )
  }

  // As in the current editor: new families come only from published, in-library ones ready for invoicing and priced today.
  const today = priceValidityToday()
  const families = (familiesResult.data?.families ?? []).filter(
    (f) => f.isPublished && f.inLibrary !== false && f.readyForInvoicing && priceValidityStatus(f, today) === 'current',
  )

  return (
    <V2QuoteEditor
      key={quoteResult.data.version.id}
      initialDetail={quoteResult.data}
      families={families}
      profile={profileResult.data}
      initialTemplates={templatesResult.data?.templates ?? []}
    />
  )
}

export default V2QuotePage
