'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'

import { relativeTime, useNotificationMessage, useNotifications } from '@/components/notifications'
import { useAuth } from '@/hooks/use-auth'
import { usePartnerAction, type PartnerAction } from '@/hooks/use-partner-action'
import { Link } from '@/i18n/navigation'
import type { NotificationDto } from '@schuco/contracts'

import { initials } from '../format'
import { Bell } from '../icons'
import { useDismiss } from '../use-dismiss'

/** One notification: the message with the company in bold, when, and Refuse / Accept on a request. */
const Item = ({ notification, run, busy }: { notification: NotificationDto; run: (company: { id: string; name: string }, action: PartnerAction) => Promise<boolean>; busy: boolean }) => {
  const t = useTranslations('notifications')
  const message = useNotificationMessage()
  const locale = useLocale()
  const company = notification.otherCompanyName ?? t('unknownCompany')
  const partner = notification.actionable && notification.otherCompanyId ? { id: notification.otherCompanyId, name: company } : null
  return (
    <li className="row" style={{ alignItems: 'flex-start', gap: 12, padding: '12px 16px', borderTop: '1px solid var(--l1)', background: notification.readAt ? undefined : 'var(--acs)' }}>
      <span className="av g sm" aria-hidden>
        {initials(company)}
      </span>
      <span className="col sp" style={{ gap: 6, minWidth: 0 }}>
        <span className="s">{message(notification.type, company, (chunks) => <b>{chunks}</b>)}</span>
        <span className="xs m">{relativeTime(notification.createdAt, locale)}</span>
        {partner ? (
          <span className="row" style={{ gap: 6 }}>
            <button type="button" className="btn o xs" disabled={busy} onClick={() => void run(partner, 'reject')}>
              {t('reject')}
            </button>
            <button type="button" className="btn p xs" disabled={busy} onClick={() => void run(partner, 'accept')}>
              {t('accept')}
            </button>
          </span>
        ) : null}
      </span>
    </li>
  )
}

/** The design's bell: a dot while something is unread, and a panel with the notifications and "Mark all as read". */
export const V2NotificationBell = () => {
  const t = useTranslations('notifications')
  const { can } = useAuth()
  const { data, failed, markAllRead } = useNotifications()
  // One at a time for the whole panel: a second answer waits for the first.
  const { run, busy } = usePartnerAction()
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, () => setOpen(false))
  if (!can('partners.manage')) return null

  const unread = data?.unreadCount ?? 0
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        className="btn o i"
        aria-label={unread > 0 ? `${t('open')} (${t('unread', { count: unread })})` : t('open')}
        aria-expanded={open}
        style={{ position: 'relative' }}
        onClick={() => setOpen((value) => !value)}
      >
        <Bell size={18} />
        {unread > 0 ? (
          <span style={{ position: 'absolute', top: 7, right: 8, width: 7, height: 7, borderRadius: '50%', background: 'var(--ac)', boxShadow: '0 0 0 2px var(--bg)' }} />
        ) : null}
      </button>
      {open ? (
        <div className="menu" role="region" aria-label={t('title')} style={{ position: 'absolute', top: 'calc(100% + 6px)', right: 0, width: 380, maxWidth: 'calc(100vw - 32px)', zIndex: 5, padding: 0 }}>
          <div className="row" style={{ padding: '14px 16px 10px' }}>
            <span className="h3 sp">{t('title')}</span>
            {unread > 0 ? (
              <>
                <span className="bd ac" style={{ height: 20, fontSize: 11 }}>
                  {t('unread', { count: unread })}
                </span>
                <button type="button" className="btn g xs" onClick={() => void markAllRead()}>
                  {t('markAllRead')}
                </button>
              </>
            ) : null}
          </div>
          <div style={{ maxHeight: 420, overflowY: 'auto' }}>
            {failed && !data ? (
              <p className="s" style={{ margin: 0, padding: '20px 16px', textAlign: 'center', color: 'var(--er)' }}>
                {t('loadFailed')}
              </p>
            ) : !data ? (
              <div className="col" style={{ gap: 10, padding: '12px 16px' }} aria-busy>
                <span className="sk" style={{ height: 14 }} />
                <span className="sk" style={{ height: 14, width: '60%' }} />
              </div>
            ) : data.notifications.length === 0 ? (
              <p className="s m" style={{ margin: 0, padding: '28px 16px', textAlign: 'center' }}>
                {t('empty')}
              </p>
            ) : (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {data.notifications.map((notification) => (
                  <Item key={notification.id} notification={notification} run={run} busy={busy !== null} />
                ))}
              </ul>
            )}
          </div>
          <Link
            href="/v2/partners"
            className="row s m"
            style={{ justifyContent: 'center', height: 44, borderTop: '1px solid var(--l1)' }}
            onClick={() => setOpen(false)}
          >
            {t('openPartners')}
          </Link>
        </div>
      ) : null}
    </div>
  )
}
