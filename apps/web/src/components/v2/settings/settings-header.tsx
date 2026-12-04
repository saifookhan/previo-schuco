'use client'

import { useTranslations } from 'next-intl'

import { PendingLink } from '@/components/ui/pending-link'
import { useAuth } from '@/hooks/use-auth'
import { canAccess, PAGE_ACCESS, type GuardedPath } from '@/lib/auth/page-access'

import { useV2Crumbs } from '../v2-shell'

export type SettingsTab = 'users' | 'access' | 'company' | 'texts' | 'audit'

/** Each tab's page and the access rule it shares with the current page. (The design's Roles tab: custom roles are switched off.) */
const TABS: { key: SettingsTab; href: string; access: GuardedPath }[] = [
  { key: 'users', href: '/v2/settings/users', access: '/app/settings/users' },
  { key: 'access', href: '/v2/settings/access-rights', access: '/app/settings/access-rights' },
  { key: 'company', href: '/v2/settings/company', access: '/app/settings/company' },
  { key: 'texts', href: '/v2/settings/texts', access: '/app/settings/company' },
  { key: 'audit', href: '/v2/settings/audit', access: '/app/settings/audit-log' },
]

/** The design's "Settings" title and its tabs, with the tab's main action on the right. */
export const SettingsHeader = ({ tab, action }: { tab: SettingsTab; action?: React.ReactNode }) => {
  const t = useTranslations('v2.settings')
  const { user } = useAuth()
  useV2Crumbs([{ label: t('title') }, { label: t(`tabs.${tab}`) }])
  // Until the session is known, at least the open tab (the server already let the page through).
  const tabs = TABS.filter((item) => (user ? canAccess(user, PAGE_ACCESS[item.access]) : item.key === tab))

  return (
    <>
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <div className="col sp">
          <h1 className="h1">{t('title')}</h1>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {tabs.map((item) => (
          <PendingLink key={item.key} href={item.href} role="tab" aria-selected={item.key === tab} className={`tab${item.key === tab ? ' on' : ''}`}>
            <span>{t(`tabs.${item.key}`)}</span>
          </PendingLink>
        ))}
        <span className="sp" />
        {action ? (
          <div className="row" style={{ gap: 8 }}>
            {action}
          </div>
        ) : null}
      </div>
    </>
  )
}
