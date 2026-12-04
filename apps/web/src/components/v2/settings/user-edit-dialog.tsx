'use client'

import { useTranslations } from 'next-intl'

import type { useUserEdit } from '@/hooks/use-user-edit'
import type { UserDto } from '@schuco/contracts'

import { AccessEmailItem, canSendAccessEmail, ITEM_STYLE } from '../access-email-button'
import { More } from '../icons'
import { MenuButton } from '../menu-button'
import { V2Portal } from '../portal'
import { V2Dialog } from '../quote-editor/v2-dialogs'
import { ToggleRow } from '../toggle-row'

/** Toggle chips for a multiple choice (roles, business units), as the design's invite dialog shows them. */
export const Chips = ({ items, picked, locked, onToggle }: { items: { id: string; name: string }[]; picked: string[]; locked?: (id: string) => boolean; onToggle: (id: string) => void }) => (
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

/** The Edit dialog of a user (name, roles, active), for the company's list and the platform-wide one. */
export const UserEditDialog = ({ user, edit }: { user: UserDto; edit: ReturnType<typeof useUserEdit> }) => {
  const t = useTranslations('v2.settings.users')
  const tu = useTranslations('settingsUsers')
  const { form, saving, error, rolesState, roleOptions, isLocked, isSelf, canToggleStatus, holdsOwnAdminRole } = edit
  return (
    <>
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
              <div className="fld">
                <label htmlFor={`v2-edit-phone-${user.id}`}>{t('phone')}</label>
                <input id={`v2-edit-phone-${user.id}`} type="tel" className="inp" maxLength={50} value={form.phone} onChange={(event) => edit.update({ phone: event.target.value })} />
                <span className="xs m">{t('phoneHint')}</span>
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
    </>
  )
}

/**
 * The "⋯" menu of a user's row, the same on both users lists: Edit, and Resend invite or Send password reset email.
 * `accessEndpoint` is the list's own route for the email.
 */
export const UserRowMenu = ({ user, edit, accessEndpoint }: { user: UserDto; edit: ReturnType<typeof useUserEdit>; accessEndpoint: string }) => {
  const tu = useTranslations('settingsUsers')
  const withEmail = canSendAccessEmail(user.status)
  if (!edit.canEdit) return null
  return (
    <MenuButton label={<More size={16} />} className="btn g xs i" align="right" ariaLabel={tu('editUser', { email: user.email })}>
      {(close) => (
        <>
          <button
            type="button"
            role="menuitem"
            className="mi"
            style={ITEM_STYLE}
            onClick={() => {
              close()
              edit.start()
            }}
          >
            {tu('edit')}
          </button>
          {withEmail ? <AccessEmailItem endpoint={accessEndpoint} email={user.email} status={user.status} close={close} /> : null}
        </>
      )}
    </MenuButton>
  )
}
