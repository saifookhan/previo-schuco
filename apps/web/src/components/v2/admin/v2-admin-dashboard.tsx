'use client'

import { useFormatter, useTranslations } from 'next-intl'

import { LoadingRegion, LoadingRegionProvider } from '@/components/ui/loading-region'
import { usePendingApprovals } from '@/hooks/use-pending-approvals'
import { Link } from '@/i18n/navigation'
import type { AdminUserDto } from '@schuco/contracts'

import { displayName as nameOf, initials, USER_STATUS_TONE } from '../format'
import { useV2Crumbs } from '../v2-shell'

const RECENT = 5

const rolesOf = (user: AdminUserDto) => user.roles.map((role) => role.name).join(', ') || user.role.name

/** Invites a company admin asked for, waiting for a super-admin: Approve sends the invite email, Reject drops it. */
const PendingApprovals = ({ pending }: { pending: AdminUserDto[] }) => {
  const t = useTranslations('v2.admin.dashboard')
  const tu = useTranslations('adminUsers')
  const tl = useTranslations('loading')
  const { busyId, error, decide } = usePendingApprovals()
  if (pending.length === 0) return null
  return (
    <section className="col">
      <div className="row" style={{ marginBottom: 6 }}>
        <h2 className="h2 sp row" style={{ gap: 8 }}>
          {t('pendingApprovals')}
          <span className="bd ac" style={{ height: 22 }}>
            {pending.length}
          </span>
        </h2>
        <Link href="/v2/admin/users?tab=pending" className="s m">
          {t('viewAll')}
        </Link>
      </div>
      {error ? (
        <div className="al er" style={{ marginBottom: 8 }}>
          <div className="t">{error}</div>
        </div>
      ) : null}
      <div className="lst">
        {pending.map((user) => (
          <div key={user.id} className="lr" aria-busy={busyId === user.id} style={{ opacity: busyId === user.id ? 0.6 : 1 }}>
            <span className="av g" style={{ width: 40, height: 40 }} aria-hidden>
              {initials(nameOf(user))}
            </span>
            <span className="col sp" style={{ minWidth: 0 }}>
              <span className="ttl ell">{nameOf(user)}</span>
              <span className="s m ell">{user.email}</span>
            </span>
            <span className="s ell" style={{ width: 180 }}>
              {user.company.name}
            </span>
            <span className="s ell" style={{ width: 120 }}>
              {rolesOf(user)}
            </span>
            <button type="button" className="btn o sm" disabled={busyId === user.id} onClick={() => void decide(user.id, 'reject')}>
              {tu('reject')}
            </button>
            <button type="button" className="btn p sm" disabled={busyId === user.id} onClick={() => void decide(user.id, 'approve')}>
              {busyId === user.id ? tl('loading') : tu('approve')}
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}

const Dashboard = ({ users, loadFailed }: { users: AdminUserDto[]; loadFailed: boolean }) => {
  const t = useTranslations('adminDashboard')
  const tv = useTranslations('v2.shell')
  const ts = useTranslations('settingsUsers.statusValue')
  const format = useFormatter()
  useV2Crumbs([{ label: tv('admin') }, { label: tv('nav.adminDashboard') }])

  const active = users.filter((user) => user.status === 'active').length
  const stats = [
    { label: t('totalUsers'), value: users.length, detail: t('acrossAllCompanies') },
    { label: t('activeUsers'), value: active, detail: t('inactiveCount', { count: users.length - active }) },
    { label: t('companies'), value: new Set(users.map((user) => user.company.id)).size, detail: t('atLeastOneUser') },
    // By primary role, like the current admin dashboard, so both show the same number.
    { label: t('superAdmins'), value: users.filter((user) => user.role.id === 'super-admin').length, detail: t('platformOperators') },
  ]
  // Invites waiting for a super-admin are in the same list (the API's /pending is this status, across companies).
  const pending = users.filter((user) => user.status === 'pending_approval')
  const recent = [...users].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, RECENT)

  return (
    <div className="page">
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <div className="col sp">
          <h1 className="h1">{t('title')}</h1>
          <p className="sub">{t('subtitle')}</p>
        </div>
      </div>
      {loadFailed ? (
        <div className="al er">
          <div className="t">{t('errorLoading')}</div>
        </div>
      ) : null}
      <LoadingRegion>
        <div className="col" style={{ gap: 32 }}>
          <div className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
            {stats.map((stat, index) => (
              <div key={stat.label} className="stat" style={index ? { boxShadow: '-1px 0 0 var(--l1)' } : undefined}>
                <span className="s m">{stat.label}</span>
                <span className="v num">{format.number(stat.value)}</span>
                <span className="xs m">{stat.detail}</span>
              </div>
            ))}
          </div>
          <PendingApprovals pending={pending} />
          <section className="col">
            <h2 className="h2" style={{ marginBottom: 6 }}>
              {t('recentUsers')}
            </h2>
            {recent.length === 0 ? <span className="s m">{t('noUsersFound')}</span> : null}
            <div className="lst">
              {recent.map((user) => (
                <div key={user.id} className="lr" style={{ minHeight: 56 }}>
                  <span className="av sm g" aria-hidden>
                    {initials(nameOf(user))}
                  </span>
                  <span className="col sp" style={{ minWidth: 0 }}>
                    <span className="ell">{nameOf(user)}</span>
                    <span className="xs m ell">{user.company.name}</span>
                  </span>
                  <span className="s m ell">{rolesOf(user)}</span>
                  <span style={{ width: 110, textAlign: 'right' }}>
                    <span className={`bd ${USER_STATUS_TONE[user.status]}`}>
                      <i />
                      {ts(user.status)}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </LoadingRegion>
    </div>
  )
}

/** The design's admin dashboard (super-admin): platform-wide figures, invites waiting for approval and the newest users. */
export const V2AdminDashboard = (props: { users: AdminUserDto[]; loadFailed: boolean }) => (
  <LoadingRegionProvider>
    <Dashboard {...props} />
  </LoadingRegionProvider>
)
