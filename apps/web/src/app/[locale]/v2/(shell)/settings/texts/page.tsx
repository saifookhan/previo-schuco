import { getTranslations } from 'next-intl/server'

import { SettingsHeader } from '@/components/v2/settings/settings-header'
import { V2Texts } from '@/components/v2/settings/v2-texts'
import { fetchFromApiResult } from '@/lib/api/server-client'
import type { ActivityTemplate, TextTemplate } from '@schuco/contracts'

/** Settings → Texts: the opening and closing texts and the activities that new quotes start with. */
const V2TextsPage = async () => {
  const t = await getTranslations('settingsCompany')
  const [templates, activities] = await Promise.all([
    fetchFromApiResult<{ templates: TextTemplate[] }>('/api/company/text-templates'),
    fetchFromApiResult<{ activities: ActivityTemplate[] }>('/api/company/activity-templates'),
  ])
  if (templates.status !== 'ok' || activities.status !== 'ok') {
    return (
      <div className="page">
        <SettingsHeader tab="texts" />
        <div className="al er">
          <div className="t">{t('errorLoading')}</div>
        </div>
      </div>
    )
  }
  return <V2Texts initialTexts={templates.data.templates} initialActivities={activities.data.activities} />
}

export default V2TextsPage
