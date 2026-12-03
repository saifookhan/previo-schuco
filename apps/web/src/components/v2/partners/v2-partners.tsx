'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useSearchParams } from 'next/navigation'
import { useMemo, useState } from 'react'

import { LoadingRegion, LoadingRegionProvider } from '@/components/ui/loading-region'
import { usePartnerAction } from '@/hooks/use-partner-action'
import { partnerTabs, type PartnerTabKey } from '@/lib/partner-tabs'
import type { PartnerDto, PartnersResponse, PartnerStatus } from '@schuco/contracts'

import { initials } from '../format'
import { More, Plus } from '../icons'
import { MenuButton } from '../menu-button'
import { V2Portal } from '../portal'
import { V2Dialog } from '../quote-editor/v2-dialogs'
import { SearchInput } from '../search-input'
import { useV2Crumbs } from '../v2-shell'

/** The design's chips and the connection status each one shows. */
const FILTERS = [
  { key: 'connected', status: 'connected' },
  { key: 'requests', status: 'received' },
  { key: 'pending', status: 'sent' },
  { key: 'notConnected', status: 'none' },
] as const satisfies readonly { key: string; status: PartnerStatus }[]

type FilterKey = (typeof FILTERS)[number]['key']

const ORDER: Record<PartnerStatus, number> = { received: 0, sent: 1, connected: 2, none: 3 }

/** The design opens on the connected ones; with none yet, everything shows. Decided when a tab opens, not on every refresh. */
const defaultFilter = (list: PartnerDto[]): FilterKey | null => (list.some((company) => company.status === 'connected') ? 'connected' : null)

/** Matches the company name, its branch names and its address. */
const matches = (company: PartnerDto, query: string) => {
  const needle = query.trim().toLocaleLowerCase()
  return !needle || [company.name, company.address ?? '', ...company.branches].some((text) => text.toLocaleLowerCase().includes(needle))
}

/** Removing a connection stops the sharing between the two companies, so it asks first. */
const RemoveDialog = ({ company, busy, onConfirm, onClose }: { company: PartnerDto; busy: boolean; onConfirm: () => void; onClose: () => void }) => {
  const t = useTranslations('partners')
  return (
    <V2Portal>
      <V2Dialog
        title={t('removeTitle', { name: company.name })}
        width={440}
        onClose={() => !busy && onClose()}
        footer={
          <>
            <button type="button" className="btn o" disabled={busy} onClick={onClose}>
              {t('cancel')}
            </button>
            <button type="button" className="btn d" disabled={busy} onClick={onConfirm}>
              {t('remove')}
            </button>
          </>
        }
      >
        <p className="s m" style={{ margin: 0 }}>
          {t('removeDescription')}
        </p>
      </V2Dialog>
    </V2Portal>
  )
}

/** One company, and what can be done with it by connection status. */
const PartnerRow = ({ company }: { company: PartnerDto }) => {
  const t = useTranslations('partners')
  const tv = useTranslations('v2.partners')
  const { run, busy } = usePartnerAction()
  const [removing, setRemoving] = useState(false)
  const idle = busy === null

  return (
    <div className="lr">
      <span className="av g" style={{ width: 40, height: 40, borderRadius: 10 }} aria-hidden>
        {initials(company.name)}
      </span>
      <span className="col sp" style={{ minWidth: 0 }}>
        <span className="ttl ell">{company.name}</span>
        {company.address ? <span className="s m ell">{company.address}</span> : null}
      </span>
      <span className="row" style={{ gap: 8 }}>
        {company.status === 'connected' ? (
          <>
            <span className="bd ok">
              <i />
              {t('status.connected')}
            </span>
            <MenuButton label={<More size={16} />} className="btn g xs i" align="right" ariaLabel={`${tv('more')}: ${company.name}`}>
              {(close) => (
                <button
                  type="button"
                  role="menuitem"
                  className="mi dg"
                  style={{ width: 220, border: 0, background: 'none', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
                  onClick={() => {
                    close()
                    setRemoving(true)
                  }}
                >
                  {t('remove')}
                </button>
              )}
            </MenuButton>
          </>
        ) : null}
        {company.status === 'received' ? (
          <>
            <span className="s m">{tv('wantsToConnect')}</span>
            <button type="button" className="btn o sm" disabled={!idle} onClick={() => void run(company, 'reject')}>
              {t('reject')}
            </button>
            <button type="button" className="btn p sm" disabled={!idle} onClick={() => void run(company, 'accept')}>
              {t('accept')}
            </button>
          </>
        ) : null}
        {company.status === 'sent' ? (
          <>
            <span className="bd">
              <i />
              {t('status.sent')}
            </span>
            <button type="button" className="btn g sm" disabled={!idle} onClick={() => void run(company, 'remove', 'sent')}>
              {t('withdraw')}
            </button>
          </>
        ) : null}
        {company.status === 'none' ? (
          <button type="button" className="btn o sm" disabled={!idle} onClick={() => void run(company, 'request')}>
            <Plus size={14} />
            {t('connect')}
          </button>
        ) : null}
      </span>
      {removing ? (
        <RemoveDialog
          company={company}
          busy={busy !== null}
          onClose={() => setRemoving(false)}
          onConfirm={() => {
            // Closed at once: a success drops this row from the list, a failure says so in a toast.
            setRemoving(false)
            void run(company, 'remove', 'connected')
          }}
        />
      ) : null}
    </div>
  )
}

const Page = ({ data, loadFailed }: { data: PartnersResponse; loadFailed: boolean }) => {
  const t = useTranslations('partners')
  const tv = useTranslations('v2.partners')
  const ts = useTranslations('v2.shell')
  useV2Crumbs([{ label: ts('nav.partners') }])
  const tabs = useMemo(() => partnerTabs(data), [data])
  // The tab opens from the URL (?tab=suppliers) and is written back to it; the lists are already here.
  const searchParams = useSearchParams()
  const [tabKey, setTabKey] = useState(searchParams.get('tab'))
  const tab = tabs.find((item) => item.key === tabKey) ?? tabs[0]
  const setTab = (key: PartnerTabKey) => {
    setTabKey(key)
    const params = new URLSearchParams(window.location.search)
    params.set('tab', key)
    // Next's own history state is kept, so Back and useSearchParams stay in step.
    window.history.replaceState(window.history.state, '', `?${params}`)
  }
  const locale = useLocale()
  const [query, setQuery] = useState('')
  const list = tab?.list ?? []
  const [filter, setFilter] = useState<FilterKey | null>(() => defaultFilter(list))
  const countOf = (status: PartnerStatus) => list.filter((company) => company.status === status).length
  const status = FILTERS.find((item) => item.key === filter)?.status

  const shown = useMemo(
    () =>
      list
        .filter((company) => matches(company, query) && (!status || company.status === status))
        .sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name, locale)),
    [list, query, status, locale],
  )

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
      {tab ? (
        <>
          <div className="tabs">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-current={item.key === tab.key ? 'page' : undefined}
                className={`tab${item.key === tab.key ? ' on' : ''}`}
                style={{ border: 0, background: 'none', font: 'inherit', cursor: 'pointer' }}
                onClick={() => {
                  setTab(item.key)
                  setFilter(defaultFilter(item.list))
                  setQuery('')
                }}
              >
                <span>
                  {t(item.key === 'clients' ? 'tabClients' : 'tabSuppliers')} <span className="ct">{item.list.length}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="row" style={{ gap: 10 }}>
            <SearchInput value={query} onChange={setQuery} placeholder={t('searchPlaceholder')} label={t('search')} width={560} />
          </div>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }} role="group">
            {FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`fb${filter === item.key ? ' on' : ''}`}
                aria-pressed={filter === item.key}
                style={{ cursor: 'pointer' }}
                // Picking the chip again shows everyone.
                onClick={() => setFilter(filter === item.key ? null : item.key)}
              >
                {tv(`filter.${item.key}`)}
                {item.key === 'requests' && countOf('received') > 0 ? (
                  <span className="bd ac" style={{ height: 20, fontSize: 11 }}>
                    {countOf('received')}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          <div className="s m">{t(tab.key === 'clients' ? 'clientsHint' : 'suppliersHint')}</div>
          <LoadingRegion>
            <div className="lst">
              {shown.length === 0 ? <div className="lr s m">{list.length === 0 ? t('empty') : t('noMatches')}</div> : null}
              {shown.map((company) => (
                <PartnerRow key={company.id} company={company} />
              ))}
            </div>
          </LoadingRegion>
        </>
      ) : loadFailed ? null : (
        <div className="lst">
          <div className="lr s m">{t('empty')}</div>
        </div>
      )}
    </div>
  )
}

/** The design's Partners: clients and suppliers, search, a status chip row, and Connect / Accept / Withdraw per company. */
export const V2Partners = (props: Parameters<typeof Page>[0]) => (
  <LoadingRegionProvider>
    <Page {...props} />
  </LoadingRegionProvider>
)
