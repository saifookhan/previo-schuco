'use client'

import { useTranslations } from 'next-intl'

import { useV2Crumbs } from '../v2-shell'

export type AdminNavKey = 'adminDashboard' | 'adminUsers' | 'adminCompanies' | 'adminAudit'

/** An admin portal page's title and hint, with the "Admin › page" breadcrumb (Admin links to the dashboard). */
export const AdminHeader = ({ nav, title, subtitle }: { nav: AdminNavKey; title: string; subtitle?: string }) => {
  const t = useTranslations('v2.shell')
  useV2Crumbs([{ label: t('admin'), href: nav === 'adminDashboard' ? undefined : '/v2/admin/dashboard' }, { label: t(`nav.${nav}`) }])
  return (
    <div className="row" style={{ alignItems: 'flex-end' }}>
      <div className="col sp">
        <h1 className="h1">{title}</h1>
        {subtitle ? <p className="sub">{subtitle}</p> : null}
      </div>
    </div>
  )
}
