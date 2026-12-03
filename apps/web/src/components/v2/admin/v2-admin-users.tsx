'use client'

import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useMemo } from 'react'

import { LoadingRegion, LoadingRegionProvider } from '@/components/ui/loading-region'
import { generateTemporaryPassword, useAdminUserInvite, type AdminInviteForm, type AdminInviteOption as Option } from '@/hooks/use-admin-user-invite'
import { useAdminUsersFilter } from '@/hooks/use-admin-users-filter'
import { usePendingApprovals } from '@/hooks/use-pending-approvals'
import type { AdminUserDto } from '@schuco/contracts'

import { displayName, initials, USER_STATUS_TONE, USER_STATUSES } from '../format'
import { Plus, Refresh, Search } from '../icons'
import { V2Portal } from '../portal'
import { V2Dialog } from '../quote-editor/v2-dialogs'
import { filterLabel, RadioMenu } from '../radio-menu'
import { useV2Crumbs } from '../v2-shell'

type AdminUsersTab = 'all' | 'pending'

const rolesOf = (user: AdminUserDto) => user.roles.map((role) => role.name).join(', ') || user.role.name

/** "Add user" (super-admin): invites into any company at once, or with a temporary password; no approval step. */
const AddUserButton = ({ companies, roles, optionsFailed }: { companies: Option[]; roles: Option[]; optionsFailed: boolean }) => {
  const t = useTranslations('adminUsers')
  const { form, saving, error, open, close, update, create } = useAdminUserInvite()
  const canSubmit = !saving && !optionsFailed && companies.length > 0 && roles.length > 0
  const select = (values: AdminInviteForm, key: 'companyId' | 'roleId', label: string, placeholder: string, options: Option[]) => (
      <div className="fld">
        <label htmlFor={`v2-admin-invite-${key}`}>{label}</label>
        <select
          id={`v2-admin-invite-${key}`}
          className="inp"
          required
          value={values[key]}
          disabled={saving || options.length === 0}
          onChange={(event) => update({ [key]: event.target.value })}
        >
          <option value="">{placeholder}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </div>
  )

  return (
    <>
      <button type="button" className="btn p" onClick={open}>
        <Plus size={15} />
        {t('addUser')}
      </button>
      {form ? (
        <V2Portal>
          <V2Dialog
            title={t('addUserTitle')}
            subtitle={t('addUserHint')}
            width={520}
            onClose={() => !saving && close()}
            footer={
              <>
                <button type="button" className="btn o" disabled={saving} onClick={close}>
                  {t('cancel')}
                </button>
                <button type="submit" form="v2-admin-invite" className="btn p" disabled={!canSubmit}>
                  {saving ? t('adding') : t('addUser')}
                </button>
              </>
            }
          >
            <form
              id="v2-admin-invite"
              className="col"
              style={{ gap: 14 }}
              onSubmit={(event) => {
                event.preventDefault()
                void create()
              }}
            >
              {optionsFailed ? <span className="s" style={{ color: 'var(--er)' }}>{t('optionsLoadFailed')}</span> : null}
              {!optionsFailed && companies.length === 0 ? <span className="s m">{t('noCompanies')}</span> : null}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                {select(form, 'companyId', t('companyLabel'), t('selectCompany'), companies)}
                {select(form, 'roleId', t('roleLabel'), t('selectRole'), roles)}
              </div>
              <div className="fld">
                <label htmlFor="v2-admin-invite-email">{t('email')}</label>
                <input id="v2-admin-invite-email" type="email" required className="inp" value={form.email} onChange={(event) => update({ email: event.target.value })} />
              </div>
              <div className="fld">
                <label htmlFor="v2-admin-invite-name">{t('name')}</label>
                <input id="v2-admin-invite-name" className="inp" value={form.name} onChange={(event) => update({ name: event.target.value })} />
              </div>
              <div className="fld">
                <label htmlFor="v2-admin-invite-password">{t('password')}</label>
                <span className="row" style={{ gap: 8 }}>
                  <input
                    id="v2-admin-invite-password"
                    className="inp sp"
                    autoComplete="off"
                    value={form.password}
                    onChange={(event) => update({ password: event.target.value })}
                  />
                  <button type="button" className="btn o" onClick={() => update({ password: generateTemporaryPassword() })}>
                    <Refresh size={14} />
                    {t('generatePassword')}
                  </button>
                </span>
              </div>
              <div className="al wa">
                <div className="t">{t('passwordTemporaryNotice')}</div>
              </div>
              {error ? <span className="s" style={{ color: 'var(--er)' }}>{error}</span> : null}
            </form>
          </V2Dialog>
        </V2Portal>
      ) : null}
    </>
  )
}

/** The invites waiting for a super-admin, each with Reject and Approve. */
const PendingList = ({ pending }: { pending: AdminUserDto[] }) => {
  const t = useTranslations('adminUsers')
  const tl = useTranslations('loading')
  const { busyId, error, decide } = usePendingApprovals()
  return (
    <>
      <span className="s m">{t('pendingApprovalsSubtitle')}</span>
      {error ? (
        <div className="al er">
          <div className="t">{error}</div>
        </div>
      ) : null}
      {pending.length === 0 ? <span className="s m">{t('noUsersFound')}</span> : null}
      <div className="lst">
        {pending.map((user) => (
          <div key={user.id} className="lr" aria-busy={busyId === user.id} style={{ opacity: busyId === user.id ? 0.6 : 1 }}>
            <span className="av g" style={{ width: 40, height: 40 }} aria-hidden>
              {initials(displayName(user))}
            </span>
            <span className="col sp" style={{ minWidth: 0 }}>
              <span className="ttl ell">{displayName(user)}</span>
              <span className="s m ell">{user.email}</span>
            </span>
            <span className="s ell" style={{ width: 180 }}>
              {user.company.name}
            </span>
            <span className="s ell" style={{ width: 140 }}>
              {rolesOf(user)}
            </span>
            <button type="button" className="btn o sm" disabled={busyId === user.id} onClick={() => void decide(user.id, 'reject')}>
              {t('reject')}
            </button>
            <button type="button" className="btn p sm" disabled={busyId === user.id} onClick={() => void decide(user.id, 'approve')}>
              {busyId === user.id ? tl('loading') : t('approve')}
            </button>
          </div>
        ))}
      </div>
    </>
  )
}

/** Every user on the platform, narrowed by text, company, role and status (in the browser: the list is already loaded). */
const Directory = ({ users }: { users: AdminUserDto[] }) => {
  const t = useTranslations('adminUsers')
  const ts = useTranslations('settingsUsers.statusValue')
  const { query, setQuery, companyId, setCompanyId, roleId, setRoleId, status, setStatus, companies, roles, filtered, filtering, clear } = useAdminUsersFilter(users)
  const menu = (value: string, setValue: (value: string) => void, label: string, allLabel: string, options: Option[]) => (
    <RadioMenu<string>
      className={`fb tall${value ? ' on' : ''}`}
      label={filterLabel(options.find((option) => option.id === value)?.name ?? label)}
      options={[{ value: '', name: allLabel }, ...options.map((option) => ({ value: option.id, name: option.name }))]}
      value={value}
      onChange={setValue}
    />
  )
  return (
    <>
      <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
        <label className="search" style={{ cursor: 'text', width: 360, flex: 'none' }}>
          <Search size={16} />
          <input
            type="search"
            value={query}
            maxLength={200}
            placeholder={t('searchPlaceholder')}
            aria-label={t('search')}
            onChange={(event) => setQuery(event.target.value)}
            style={{ flex: 1, border: 0, outline: 0, background: 'none', font: 'inherit', color: 'var(--fg)' }}
          />
        </label>
        {menu(companyId, setCompanyId, t('company'), t('allCompanies'), companies)}
        {menu(roleId, setRoleId, t('role'), t('allRoles'), roles)}
        {menu(status, setStatus, t('status'), t('allStatuses'), USER_STATUSES.map((id) => ({ id, name: ts(id) })))}
        {filtering ? (
          <button type="button" className="btn g sm" onClick={clear}>
            {t('clearFilters')}
          </button>
        ) : null}
      </div>
      {filtering ? <span className="s m">{t('usersCountFiltered', { count: filtered.length, total: users.length })}</span> : null}
      <div className="lst">
        <div className="lr hd">
          <span style={{ width: 40 }} />
          <span className="sp">{t('name')}</span>
          <span style={{ width: 180 }}>{t('company')}</span>
          <span style={{ width: 160 }}>{t('role')}</span>
          <span style={{ width: 130 }}>{t('status')}</span>
        </div>
        {filtered.length === 0 ? <div className="lr s m">{filtering ? t('noUsersMatch') : t('noUsersFound')}</div> : null}
        {filtered.map((user) => (
          <div key={user.id} className="lr">
            <span className="av g" style={{ width: 40, height: 40 }} aria-hidden>
              {initials(displayName(user))}
            </span>
            <span className="col sp" style={{ minWidth: 0 }}>
              <span className="ttl ell">{displayName(user)}</span>
              <span className="s m ell">{user.email}</span>
            </span>
            <span className="s ell" style={{ width: 180 }}>
              {user.company.name}
            </span>
            <span className="s ell" style={{ width: 160 }}>
              {rolesOf(user)}
            </span>
            <span style={{ width: 130 }}>
              <span className={`bd ${USER_STATUS_TONE[user.status]}`}>
                <i />
                {ts(user.status)}
              </span>
            </span>
          </div>
        ))}
      </div>
    </>
  )
}

const Page = ({
  users,
  companies,
  roles,
  optionsFailed,
  loadFailed,
}: {
  users: AdminUserDto[]
  companies: Option[]
  roles: Option[]
  optionsFailed: boolean
  loadFailed: boolean
}) => {
  const t = useTranslations('adminUsers')
  const tv = useTranslations('v2.shell')
  const ta = useTranslations('v2.admin.users')
  // The tab lives in the URL (?tab=pending), so the sidebar link, reload, Back and shared links all agree.
  const searchParams = useSearchParams()
  const tab: AdminUsersTab = searchParams.get('tab') === 'pending' ? 'pending' : 'all'
  // Only the address changes: the list is already loaded, so no server round trip.
  const setTab = (key: AdminUsersTab) => window.history.replaceState(null, '', key === 'pending' ? '?tab=pending' : window.location.pathname)
  useV2Crumbs([{ label: tv('admin'), href: '/v2/admin/dashboard' }, { label: tv('nav.adminUsers') }])
  // Invites waiting for a super-admin are in the same list (the API's /pending is this status, across companies).
  const pending = useMemo(() => users.filter((user) => user.status === 'pending_approval'), [users])
  const tabButton = (key: AdminUsersTab, label: string, count: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === key}
      className={`tab${tab === key ? ' on' : ''}`}
      style={{ border: 0, background: 'none', font: 'inherit', cursor: 'pointer' }}
      onClick={() => setTab(key)}
    >
      <span>
        {label} <span className="ct">{count}</span>
      </span>
    </button>
  )

  return (
    <div className="page">
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <div className="col sp">
          <h1 className="h1">{tv('nav.adminUsers')}</h1>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {tabButton('all', ta('all'), users.length)}
        {tabButton('pending', ta('pending'), pending.length)}
        <span className="sp" />
        <AddUserButton companies={companies} roles={roles} optionsFailed={optionsFailed} />
      </div>
      {loadFailed ? (
        <div className="al er">
          <div className="t">{t('errorLoading')}</div>
        </div>
      ) : null}
      {/* Without the list there is nothing to show; "no users" would be wrong on either tab. */}
      {loadFailed ? null : (
        <LoadingRegion>
          <div className="col" style={{ gap: 16 }}>
            {tab === 'pending' ? <PendingList pending={pending} /> : <Directory users={users} />}
          </div>
        </LoadingRegion>
      )}
    </div>
  )
}

/** The design's Admin → Users (super-admin): everyone on the platform, the invites waiting for approval, and Add user. */
export const V2AdminUsers = (props: Parameters<typeof Page>[0]) => (
  <LoadingRegionProvider>
    <Page {...props} />
  </LoadingRegionProvider>
)
