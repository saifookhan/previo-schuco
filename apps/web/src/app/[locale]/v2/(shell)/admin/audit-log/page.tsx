import { getTranslations } from 'next-intl/server'

import { AdminHeader } from '@/components/v2/admin/admin-header'
import { V2Audit } from '@/components/v2/settings/v2-audit'
import { fetchFromApiResult } from '@/lib/api/server-client'
import type { CompaniesListResponse } from '@schuco/contracts'

/** Admin → Audit log in the client's design: every company's entries, with a Company filter. */
const V2AdminAuditPage = async () => {
  const t = await getTranslations('auditLog')
  const result = await fetchFromApiResult<CompaniesListResponse>('/api/admin/companies')
  const companies = (result.data?.companies ?? []).map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name))
  return (
    <V2Audit
      header={<AdminHeader nav="adminAudit" title={t('title')} subtitle={t('subtitleAdmin')} />}
      companies={companies}
      companiesFailed={result.status !== 'ok'}
    />
  )
}

export default V2AdminAuditPage
