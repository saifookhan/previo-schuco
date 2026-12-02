import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { V2FamilyDetail, type V2FamilyTab } from '@/components/v2/family-detail/v2-family-detail'
import { fetchFromApiResult } from '@/lib/api/server-client'
import type { ProductFamilyDetail } from '@/types/product-family'
import { priceValidityToday, type FamilyVersionsResponse } from '@schuco/contracts'

const TABS: V2FamilyTab[] = ['overview', 'prices', 'versions', 'history']

interface V2FamilyPageProps {
  params: Promise<{ id: string }>
  /** `compare`: open Versions compared with this version (the quote editor's "See changes"). */
  searchParams: Promise<{ tab?: string; compare?: string }>
}

/** One product family in the client's design: the Overview, Price tables, Versions and History tabs. */
const V2FamilyPage = async ({ params, searchParams }: V2FamilyPageProps) => {
  const { id } = await params
  const { tab: tabParam, compare } = await searchParams
  const t = await getTranslations('v2.family')
  const [result, versionsResult] = await Promise.all([
    fetchFromApiResult<ProductFamilyDetail>(`/api/product-families/${id}`),
    fetchFromApiResult<FamilyVersionsResponse>(`/api/product-families/${id}/versions`),
  ])

  if (result.status !== 'ok') {
    if (result.status === 'not_found') notFound()
    return (
      <div className="page">
        <div className="al er">
          <div className="t">{t('errorLoading')}</div>
        </div>
      </div>
    )
  }

  const tab = TABS.find((value) => value === tabParam) ?? (compare ? 'versions' : 'overview')
  return (
    <V2FamilyDetail
      detail={result.data}
      versions={versionsResult.status === 'ok' ? versionsResult.data : null}
      tab={tab}
      compare={typeof compare === 'string' ? compare : undefined}
      today={priceValidityToday()}
      renderedAt={new Date().toISOString()}
    />
  )
}

export default V2FamilyPage
