'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useState } from 'react'

import { LoadingRegion, LoadingRegionProvider } from '@/components/ui/loading-region'
import { useUserEdit } from '@/hooks/use-user-edit'
import { useUserInvite } from '@/hooks/use-user-invite'
import type { BusinessUnit, CompanyProfileResponse, UserDto } from '@schuco/contracts'

import { initials } from '../format'
import { ChevronDown, Info, Pencil, Search } from '../icons'
import { V2Portal } from '../portal'
import { V2Dialog } from '../quote-editor/v2-dialogs'
import { RadioMenu } from '../radio-menu'
import { ToggleRow } from '../toggle-row'
import { SettingsHeader } from './settings-header'

type Status = UserDto['status']
const STATUSES: Status[] = ['active', 'invited', 'pending_approval', 'invite_failed', 'inactive']
const STATUS_TONE: Record<Status, string> = { active: 'ok', invited: 'wa', pending_approval: '', invite_failed: 'er', inactive: 'arc' }

/** Toggle chips for a multiple choice (roles, business units), as the design's invite dialog shows them. */
const Chips = ({ items, picked, locked, onToggle }: { items: { id: string; name: string }[]; picked: string[]; locked?: (id: string) => boolean; onToggle: (id: string) => void }) => (
  <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
    {items.map((item) => {
      const on = picked.includes(item.id)
      return (
        <button
          key={item.id}
          type="button"
          className={`fb${on ? ' on' : ''}`}
          aria-pressed={on}
          disabled={locked?.(item.id)}
          style={{ height: 32, cursor: locked?.(item.id) ? 'not-allowed' : 'pointer', opacity: locked?.(item.id) ? 0.6 : 1 }}
          onClick={() => onToggle(item.id)}
        >
          {item.name}
        </button>
      )
    })}
  </div>
)

/** The design's "Invite user": name, email, roles and business units; Schüco approves before the email goes out. */
const InviteButton = () => {
  const t = useTranslations('v2.settings.users')
  const tu = useTranslations('settingsUsers')
  const { form, saving, error, roles, rolesState, open, close, update, toggle, create } = useUserInvite()
  const units = useBusinessUnits(form !== null)

  return (
    <>
      <button type="button" className="btn p" onClick={open}>
        {t('invite')}
      </button>
      {form ? (
        <V2Portal>
          <V2Dialog
            title={t('invite')}
            width={520}
            onClose={close}
            footer={
              <>
                <button type="button" className="btn o" disabled={saving} onClick={close}>
                  {tu('cancel')}
                </button>
                <button type="submit" form="v2-invite-form" className="btn p" disabled={saving || rolesState !== 'ready'}>
                  {saving ? t('sending') : t('sendForApproval')}
                </button>
              </>
            }
          >
            <form
              id="v2-invite-form"
              className="col"
              style={{ gap: 16 }}
              onSubmit={(event) => {
                event.preventDefault()
                void create()
              }}
            >
              <div className="fld">
                <label htmlFor="v2-invite-name">{t('fullName')}</label>
                <input id="v2-invite-name" className="inp" maxLength={200} value={form.name} onChange={(event) => update({ name: event.target.value })} />
              </div>
              <div className="fld">
                <label htmlFor="v2-invite-email">{tu('email')}</label>
                <input id="v2-invite-email" type="email" className="inp" required value={form.email} onChange={(event) => update({ email: event.target.value })} />
              </div>
              <div className="col" style={{ gap: 8 }} role="group" aria-labelledby="v2-invite-roles">
                <span id="v2-invite-roles" className="lbl">
                  {tu('role')}
                </span>
                {rolesState === 'loading' ? <span className="xs m">{tu('rolesLoading')}</span> : null}
                {rolesState === 'failed' ? <span className="xs" style={{ color: 'var(--er)' }}>{tu('rolesLoadFailed')}</span> : null}
                {rolesState === 'ready' ? <Chips items={roles} picked={form.roleIds} onToggle={(id) => toggle('roleIds', id)} /> : null}
              </div>
              {units.state === 'failed' ? <span className="xs" style={{ color: 'var(--er)' }}>{t('businessUnitsFailed')}</span> : null}
              {units.list.length > 0 ? (
                <div className="col" style={{ gap: 8 }} role="group" aria-labelledby="v2-invite-units">
                  <span id="v2-invite-units" className="lbl">
                    {t('businessUnits')}
                  </span>
                  <Chips items={units.list} picked={form.businessUnitIds} onToggle={(id) => toggle('businessUnitIds', id)} />
                </div>
              ) : null}
              <div className="al inf">
                <Info size={18} />
                <div className="t">
                  <span>{t('inviteInfo')}</span>
                </div>
              </div>
              {error ? (
                <div className="al er">
                  <div className="t">{error}</div>
                </div>
              ) : null}
            </form>
          </V2Dialog>
        </V2Portal>
      ) : null}
    </>
  )
}

/** One user's row, with its Edit dialog (name, roles, active). */
const UserRow = ({ user }: { user: UserDto }) => {
  const t = useTranslations('v2.settings.users')
  const tu = useTranslations('settingsUsers')
  const edit = useUserEdit(user)
  const { form, saving, error, rolesState, roleOptions, isLocked, isSelf, canToggleStatus, holdsOwnAdminRole } = edit
  const label = user.name?.trim() || user.email
  const extraRoles = user.roles.length - 1

  return (
    <div className="lr">
      <span className="av" style={{ width: 40, height: 40 }} aria-hidden>
        {initials(label)}
      </span>
      <span className="col sp" style={{ minWidth: 0 }}>
        <span className="ttl ell">{label}</span>
        <span className="s m ell">{user.email}</span>
      </span>
      <span className="s ell" style={{ width: 160 }} title={user.roles.map((role) => role.name).join(', ')}>
        {user.role.name}
        {extraRoles > 0 ? <span className="m"> +{extraRoles}</span> : null}
      </span>
      <span style={{ width: 210 }} className="row">
        <span className={`bd ${STATUS_TONE[user.status]}`}>
          <i />
          {tu(`statusValue.${user.status}`)}
        </span>
      </span>
      <span style={{ width: 28 }}>
        {edit.canEdit ? (
          <button type="button" className="btn g xs i" aria-label={tu('editUser', { email: user.email })} title={tu('edit')} onClick={edit.start}>
            <Pencil size={14} />
          </button>
        ) : null}
      </span>

      {form ? (
        // At the v2 root: outside the row (its hover and font) and the list's loading region.
        <V2Portal>
          <V2Dialog
            title={tu('editTitle')}
            subtitle={user.email}
            width={520}
            onClose={edit.close}
            footer={
              <>
                <button type="button" className="btn o" disabled={saving} onClick={edit.close}>
                  {tu('cancel')}
                </button>
                <button type="submit" form={`v2-edit-${user.id}`} className="btn p" disabled={saving || rolesState !== 'ready' || form.roleIds.length === 0}>
                  {saving ? tu('saving') : tu('save')}
                </button>
              </>
            }
          >
            <form
              id={`v2-edit-${user.id}`}
              className="col"
              style={{ gap: 16 }}
              onSubmit={(event) => {
                event.preventDefault()
                void edit.save()
              }}
            >
              <div className="fld">
                <label htmlFor={`v2-edit-name-${user.id}`}>{t('fullName')}</label>
                <input id={`v2-edit-name-${user.id}`} className="inp" maxLength={200} value={form.name} onChange={(event) => edit.update({ name: event.target.value })} />
              </div>
              <div className="col" style={{ gap: 8 }} role="group" aria-labelledby={`v2-edit-roles-${user.id}`}>
                <span id={`v2-edit-roles-${user.id}`} className="lbl">
                  {tu('role')}
                </span>
                {rolesState === 'loading' ? <span className="xs m">{tu('rolesLoading')}</span> : null}
                {rolesState === 'failed' ? <span className="xs" style={{ color: 'var(--er)' }}>{tu('rolesLoadFailed')}</span> : null}
                {rolesState === 'ready' ? <Chips items={roleOptions} picked={form.roleIds} locked={isLocked} onToggle={edit.toggleRole} /> : null}
                {holdsOwnAdminRole ? <span className="xs m">{tu('ownAdminRoleHint')}</span> : null}
              </div>
              {canToggleStatus ? (
                isSelf ? (
                  <span className="xs m">{tu('activeSelfHint')}</span>
                ) : (
                  <ToggleRow on={form.active} label={tu('activeLabel')} hint={tu('activeHint')} onChange={(active) => edit.update({ active })} />
                )
              ) : (
                <span className="xs m">{tu('statusPendingHint')}</span>
              )}
              {error ? (
                <div className="al er">
                  <div className="t">{error}</div>
                </div>
              ) : null}
            </form>
          </V2Dialog>
        </V2Portal>
      ) : null}
    </div>
  )
}

const filterLabel = (text: string) => (
  <>
    {text}
    <ChevronDown size={14} />
  </>
)

/** The company's business units for the invite dialog, loaded when it opens (the page doesn't need them). */
const useBusinessUnits = (open: boolean) => {
  const [list, setList] = useState<BusinessUnit[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  useEffect(() => {
    if (!open) return
    let cancelled = false
    setState('loading')
    fetch('/api/company/profile?logos=false', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status))
        const data = (await response.json()) as CompanyProfileResponse
        if (cancelled) return
        setList(data.businessUnits)
        setState('ready')
      })
      .catch(() => !cancelled && setState('failed'))
    return () => {
      cancelled = true
    }
  }, [open])
  return { list, state }
}

/** The design's Settings → Users: the company's users with search, Role and Status filters, Invite and Edit. */
export const V2Users = ({ users, loadFailed }: { users: UserDto[]; loadFailed: boolean }) => {
  const t = useTranslations('v2.settings.users')
  const tu = useTranslations('settingsUsers')
  const [query, setQuery] = useState('')
  const [pickedRole, setRole] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  const roles = useMemo(() => {
    const byId = new Map<string, string>()
    for (const user of users) for (const item of user.roles) byId.set(item.id, item.name)
    return [...byId].map(([value, name]) => ({ value, name }))
  }, [users])
  // A role nobody holds any more (after an edit) stops filtering, rather than hiding every row.
  const role = roles.some((item) => item.value === pickedRole) ? pickedRole : null
  const needle = query.trim().toLocaleLowerCase()
  const shown = users.filter(
    (user) =>
      (!needle || [user.name ?? '', user.email].some((text) => text.toLocaleLowerCase().includes(needle))) &&
      (!role || user.roles.some((item) => item.id === role)) &&
      (!status || user.status === status),
  )

  return (
    <LoadingRegionProvider>
      <div className="page">
        <SettingsHeader tab="users" action={<InviteButton />} />
        <div className="row" style={{ gap: 10 }}>
          <label className="search sm" style={{ cursor: 'text', width: 320, flex: 'none' }}>
            <Search size={16} />
            <input
              type="search"
              value={query}
              maxLength={200}
              placeholder={t('search')}
              aria-label={t('search')}
              onChange={(event) => setQuery(event.target.value)}
              style={{ flex: 1, border: 0, outline: 0, background: 'none', font: 'inherit', color: 'var(--fg)' }}
            />
          </label>
          <RadioMenu<string | null>
            className={`fb${role ? ' on' : ''}`}
            label={filterLabel(roles.find((item) => item.value === role)?.name ?? t('roleFilter'))}
            options={[{ value: null, name: t('allRoles') }, ...roles]}
            value={role}
            onChange={setRole}
          />
          <RadioMenu<string | null>
            className={`fb${status ? ' on' : ''}`}
            label={filterLabel(status ? tu(`statusValue.${status}`) : t('statusFilter'))}
            options={[{ value: null, name: t('allStatuses') }, ...STATUSES.map((value) => ({ value, name: tu(`statusValue.${value}`) }))]}
            value={status}
            onChange={setStatus}
          />
        </div>
        <div className="al inf">
          <Info size={18} />
          <div className="t">
            <span>{t('approvalInfo')}</span>
          </div>
        </div>
        {loadFailed ? (
          <div className="al er">
            <div className="t">{tu('errorLoading')}</div>
          </div>
        ) : null}
        <LoadingRegion>
          <div className="lst">
            <div className="lr hd">
              <span style={{ width: 40 }} />
              <span className="sp">{tu('name')}</span>
              <span style={{ width: 160 }}>{tu('role')}</span>
              <span style={{ width: 210 }}>{tu('status')}</span>
              <span style={{ width: 28 }} />
            </div>
            {shown.map((user) => (
              <UserRow key={user.id} user={user} />
            ))}
            {!loadFailed && shown.length === 0 ? <div className="lr s m">{users.length === 0 ? tu('noUsersFound') : t('noMatches')}</div> : null}
          </div>
        </LoadingRegion>
      </div>
    </LoadingRegionProvider>
  )
}
