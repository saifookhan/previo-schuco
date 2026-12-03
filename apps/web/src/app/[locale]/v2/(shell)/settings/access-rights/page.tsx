import { getTranslations } from 'next-intl/server'

import { SettingsHeader } from '@/components/v2/settings/settings-header'
import { V2AccessRights } from '@/components/v2/settings/v2-access-rights'
import { fetchFromApiResult } from '@/lib/api/server-client'
import type { RolePermissionsResponse } from '@schuco/contracts'

/** Settings → Access rights in the client's design: the global role × permission matrix. */
const V2AccessRightsPage = async () => {
  const t = await getTranslations('settingsAccessRights')
  const result = await fetchFromApiResult<RolePermissionsResponse>('/api/admin/role-permissions')
  if (result.status !== 'ok') {
    return (
      <div className="page">
        <SettingsHeader tab="access" />
        <div className="al er">
          <div className="t">{t('errorLoading')}</div>
        </div>
      </div>
    )
  }
  return <V2AccessRights initial={result.data} />
}

export default V2AccessRightsPage
