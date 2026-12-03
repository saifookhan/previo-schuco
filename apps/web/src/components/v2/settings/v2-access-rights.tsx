'use client'

import { useTranslations } from 'next-intl'
import { useMemo } from 'react'

import { permissionKey, useRolePermissions } from '@/hooks/use-role-permissions'
import type { Permission, RolePermissionsResponse } from '@schuco/contracts'

import { Lock } from '../icons'
import { SettingsHeader } from './settings-header'

const COLUMN = 120
const ROW: React.CSSProperties = { padding: '0 8px', borderTop: '1px solid var(--l1)', minWidth: 'fit-content' }
const CELL: React.CSSProperties = { width: COLUMN, flex: 'none', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6 }

/** The permissions under the design's group rows (Catalog, Quotes…), in the API's order. */
const groupsOf = (permissions: Permission[]) => {
  const groups: { key: string; permissions: Permission[] }[] = []
  for (const permission of permissions) {
    const key = permission.split('.')[0]
    const last = groups[groups.length - 1]
    if (last?.key === key) last.permissions.push(permission)
    else groups.push({ key, permissions: [permission] })
  }
  return groups
}

/** The design's Settings → Access rights: one switch per role and permission (super-admin, for every company). */
export const V2AccessRights = ({ initial }: { initial: RolePermissionsResponse }) => {
  const t = useTranslations('settingsAccessRights')
  const tv = useTranslations('v2.settings.access')
  const { dirty, isDefault, saving, message, roleDescription, lockReason, isAllowed, toggle, discard, save } = useRolePermissions(initial)
  const { roles } = initial
  const groups = useMemo(() => groupsOf(initial.permissions), [initial.permissions])

  return (
    <div className="page">
      <SettingsHeader tab="access" />
      <p className="s m" style={{ margin: 0, maxWidth: 720 }}>
        {t('subtitle')}
      </p>
      {isDefault ? <span className="xs m">{t('usingDefaults')}</span> : null}

      <div className="card" style={{ padding: '4px 8px', overflowX: 'auto' }}>
        <div role="table" aria-label={t('permissionMatrix')}>
          <div role="row" className="row" style={{ ...ROW, borderTop: 0, height: 48 }}>
            <span role="columnheader" className="sp s m" style={{ minWidth: 220 }}>
              {t('permissionHeader')}
            </span>
            {roles.map((role) => (
              <span key={role.id} role="columnheader" className="s" aria-describedby={`v2-role-${role.id}`} style={{ width: COLUMN, flex: 'none', textAlign: 'center' }}>
                {role.name}
              </span>
            ))}
          </div>
          {groups.map((group) => (
            <div key={group.key} role="rowgroup">
              <div role="row" className="row" style={{ ...ROW, height: 44 }}>
                <span role="rowheader" className="s m">
                  {tv(`groups.${group.key}`)}
                </span>
              </div>
              {group.permissions.map((permission) => {
                const label = t(`permissionLabels.${permissionKey(permission)}`)
                return (
                  <div key={permission} role="row" className="row" style={{ ...ROW, minHeight: 52, padding: '8px' }}>
                    <span role="rowheader" className="col sp" style={{ minWidth: 220 }}>
                      <span>{label}</span>
                      <span className="xs m">{t(`permissionHints.${permissionKey(permission)}`)}</span>
                    </span>
                    {roles.map((role) => {
                      const allowed = isAllowed(role.id, permission)
                      const lock = lockReason(role.id, permission)
                      return (
                        <span key={role.id} role="cell" style={CELL}>
                          {/* aria-disabled, not disabled: a locked switch stays focusable so its reason can be read. */}
                          <button
                            type="button"
                            role="switch"
                            className={`tg${allowed ? ' on' : ''}`}
                            aria-checked={allowed}
                            aria-label={`${role.name} — ${label}`}
                            aria-disabled={lock !== null || saving}
                            aria-description={lock ?? undefined}
                            title={lock ?? undefined}
                            style={{ cursor: lock || saving ? 'not-allowed' : 'pointer', opacity: lock || saving ? 0.5 : 1 }}
                            onClick={() => lock === null && toggle(role.id, permission)}
                          />
                          {lock ? (
                            <span className="m" title={lock} aria-hidden style={{ display: 'flex' }}>
                              <Lock size={13} />
                            </span>
                          ) : null}
                        </span>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>

      {/* What each role is for, readable on touch and by keyboard (the header names point here). */}
      <dl className="kv" style={{ gridTemplateColumns: 'max-content 1fr', margin: 0, maxWidth: 720 }}>
        {roles.map((role) => (
          <div key={role.id} style={{ display: 'contents' }}>
            <dt className="s">{role.name}</dt>
            <dd id={`v2-role-${role.id}`} className="s m">
              {roleDescription(role)}
            </dd>
          </div>
        ))}
      </dl>
      <span className="row xs m" style={{ gap: 6 }}>
        <Lock size={13} />
        {t('lockSuperAdmin')} · {t('lockCompanyAdminUsers')}
      </span>

      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className="xs m sp">{t('capabilityNote')}</span>
        {/* Always in the page, so the screen reader announces the text when it appears. */}
        <span className="s" role="status" style={{ color: message?.kind === 'ok' ? 'var(--ok)' : 'var(--er)' }}>
          {message?.text}
        </span>
        <button type="button" className="btn g" disabled={!dirty || saving} onClick={discard}>
          {t('discard')}
        </button>
        <button type="button" className="btn p" disabled={!dirty || saving} onClick={() => void save()}>
          {saving ? t('saving') : t('saveChanges')}
        </button>
      </div>
    </div>
  )
}
