import { getTranslations } from 'next-intl/server'

import { V2Company } from '@/components/v2/settings/v2-company'
import { SettingsHeader } from '@/components/v2/settings/settings-header'
import { fetchFromApiResult } from '@/lib/api/server-client'
import type { CompanyProfileResponse } from '@schuco/contracts'

/** Settings → Company in the client's design: what the printed quotes show, and the saved texts. */
const V2CompanyPage = async () => {
  const t = await getTranslations('settingsCompany')
  const profile = await fetchFromApiResult<CompanyProfileResponse>('/api/company/profile')
  if (profile.status !== 'ok') {
    return (
      <div className="page">
        <SettingsHeader tab="company" />
        <div className="al er">
          <div className="t">{t('errorLoading')}</div>
        </div>
      </div>
    )
  }
  return <V2Company initialProfile={profile.data} />
}

export default V2CompanyPage
