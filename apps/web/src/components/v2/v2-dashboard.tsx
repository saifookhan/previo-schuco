'use client'

import Link from 'next/link'
import { useFormatter, useTranslations } from 'next-intl'
import { useState } from 'react'

import { LoadingRegion, LoadingRegionProvider } from '@/components/ui/loading-region'
import { PendingLink } from '@/components/ui/pending-link'
import { useAuth } from '@/hooks/use-auth'
import type { DashboardFilters } from '@/lib/dashboard-filters'
import type { DashboardQuoteRef, DashboardResponse, QuoteStatus } from '@schuco/contracts'

import { useEuro } from './format'
import { ChevronDown, ChevronRight, Users } from './icons'
import { StatusBadge } from './status-badge'
import { useDismiss } from './use-dismiss'
import { useV2Crumbs } from './v2-shell'

const PERIODS = ['week', 'month', 'year'] as const

/** The design's colours for the stacked bars and the funnel. */
const STATUS_COLOR: Partial<Record<QuoteStatus, string>> = {
  draft: 'var(--silver)',
  invoiced: 'var(--lilac)',
  accepted: 'var(--ac)',
  lost: '#D49A93',
  on_hold: '#E3C28A',
}
const CHART_STATUSES = ['draft', 'invoiced', 'accepted'] as const
const FUNNEL_STATUSES = ['draft', 'invoiced', 'accepted', 'lost', 'on_hold'] as const
const CHART_H = 150
const DAY_MS = 86_400_000

/** The hour on Rome's clock; a fixed locale, since some (German: "9 Uhr") add words to the number. */
const romeHour = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Rome' })

const dashboardHref = (filters: DashboardFilters) => {
  const query = new URLSearchParams()
  if (filters.period !== 'month') query.set('period', filters.period)
  if (filters.includeTest) query.set('includeTest', '1')
  if (filters.salespersonId) query.set('salespersonId', filters.salespersonId)
  return query.size > 0 ? `/v2/dashboard?${query.toString()}` : '/v2/dashboard'
}

const quoteHref = (quote: DashboardQuoteRef) => `/v2/quotes/${quote.id}?version=${quote.latestVersion}&alternative=${quote.alternative}`

/** A `YYYY-MM-DD` day as a Date that formats as that day in UTC. */
const day = (ymd: string) => new Date(`${ymd}T12:00:00Z`)

const dayBefore = (ymd: string) => new Date(day(ymd).getTime() - DAY_MS).toISOString().slice(0, 10)

/**
 * "1 Nov – 30 Nov 2026" from an inclusive start and exclusive end. Built by hand: Intl's range format
 * spaces differ between Node and the browser, which breaks hydration.
 */
const useDayRange = () => {
  const format = useFormatter()
  return (start: string, endExclusive: string, withYear = true) => {
    const end = dayBefore(endExclusive)
    const full = (ymd: string) => format.dateTime(day(ymd), { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'UTC' })
    if (start === end) return full(end)
    // The start without its year when both share one; locales order day and month themselves.
    const from = format.dateTime(day(start), { day: 'numeric', month: 'short', ...(withYear && start.slice(0, 4) !== end.slice(0, 4) ? { year: 'numeric' } : {}), timeZone: 'UTC' })
    return `${from} – ${full(end)}`
  }
}

const SalespersonMenu = ({ data, filters }: { data: DashboardResponse; filters: DashboardFilters }) => {
  const t = useTranslations('v2.dashboard')
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, () => setOpen(false))
  const current = data.salespeople.find((person) => person.id === filters.salespersonId)
  const item = (id: string | null, label: string) => (
    <PendingLink key={id ?? 'all'} href={dashboardHref({ ...filters, salespersonId: id })} role="menuitem" className={`mi${filters.salespersonId === id ? ' on' : ''}`} onClick={() => setOpen(false)}>
      {label}
    </PendingLink>
  )
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className={`fb${filters.salespersonId ? ' on' : ''}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <Users size={16} />
        {/* A filter from an old link can name someone no longer listed: still show that a filter is on. */}
        {filters.salespersonId ? (current?.name ?? t('unknownSalesperson')) : t('allSalespeople')}
        <ChevronDown size={14} />
      </button>
      {open ? (
        <div className="menu" role="menu" style={{ position: 'absolute', top: 46, left: 0, zIndex: 5, width: 260, maxHeight: 360, overflow: 'auto' }}>
          {item(null, t('allSalespeople'))}
          {data.salespeople.map((person) => item(person.id, person.name ?? t('unknownSalesperson')))}
        </div>
      ) : null}
    </div>
  )
}

/** Quotes created per bucket, stacked by status: weeks for the week and month views, months for the year. */
const OverTimeChart = ({ data }: { data: DashboardResponse }) => {
  const t = useTranslations('v2.dashboard')
  const tStatus = useTranslations('quotes.statusValue')
  const format = useFormatter()
  const dayRange = useDayRange()
  const { bucket, points } = data.overTime
  const max = Math.max(1, ...points.map((point) => CHART_STATUSES.reduce((sum, status) => sum + point.byStatus[status].count, 0)))
  const month = (ymd: string) => format.dateTime(day(ymd), { month: 'short', timeZone: 'UTC' })
  // As the design labels weeks: the month's name where a new month starts, else the day.
  const label = (start: string, index: number) =>
    bucket === 'month' || index === 0 || start.slice(5, 7) !== points[index - 1]!.start.slice(5, 7) ? month(start) : String(Number(start.slice(8, 10)))

  if (points.every((point) => CHART_STATUSES.every((status) => point.byStatus[status].count === 0))) {
    return <div className="s m" style={{ height: CHART_H + 26, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{t('overTimeEmpty')}</div>
  }
  return (
    <div className="row" style={{ alignItems: 'flex-end', gap: 6 }} role="list">
      {points.map((point, index) => {
        // Top to bottom as the design stacks them: in progress, finalised, won.
        const stacked = CHART_STATUSES.filter((status) => point.byStatus[status].count > 0)
        const summary = `${dayRange(point.start, point.end, false)}: ${CHART_STATUSES.map((status) => `${tStatus(status)} ${point.byStatus[status].count}`).join(', ')}`
        return (
          <div key={point.start} role="listitem" className="col" style={{ flex: 1, alignItems: 'center', gap: 8 }} title={summary} aria-label={summary}>
            <div className="col" style={{ height: CHART_H, width: '100%', maxWidth: 28, justifyContent: 'flex-end', gap: 2 }}>
              {stacked.map((status, i) => (
                <span
                  key={status}
                  style={{
                    height: Math.max(3, (point.byStatus[status].count / max) * (CHART_H - 2 * (stacked.length - 1))),
                    background: STATUS_COLOR[status],
                    borderRadius: `${i === 0 ? '4px 4px' : '0 0'} ${i === stacked.length - 1 ? '4px 4px' : '0 0'}`,
                  }}
                />
              ))}
            </div>
            <span className="xs m" style={{ whiteSpace: 'nowrap' }}>
              {label(point.start, index)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/** The design's dashboard: the period's figures, quotes over time, the status funnel, recent and idle quotes. */
export const V2Dashboard = ({ data, filters, now: nowIso }: { data: DashboardResponse | null; filters: DashboardFilters; now: string }) => (
  <LoadingRegionProvider>
    <DashboardView data={data} filters={filters} nowIso={nowIso} />
  </LoadingRegionProvider>
)

const DashboardView = ({ data, filters, nowIso }: { data: DashboardResponse | null; filters: DashboardFilters; nowIso: string }) => {
  const t = useTranslations('v2.dashboard')
  const tStatus = useTranslations('quotes.statusValue')
  const format = useFormatter()
  const euro = useEuro()
  const whole = useEuro(0)
  const dayRange = useDayRange()
  const { user } = useAuth()
  useV2Crumbs([{ label: t('title') }])

  // The server's clock, passed down, so the server render and hydration agree.
  const now = new Date(nowIso)
  const hour = Number(romeHour.format(now))
  const greeting = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'
  const firstName = user?.name?.split(/\s+/)[0]
  const funnelMax = data ? Math.max(1, ...FUNNEL_STATUSES.map((key) => data.funnel[key].count)) : 1

  return (
    <div className="page">
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <div className="col sp">
          <h1 className="h1">{firstName ? t(`greeting.${greeting}`, { name: firstName }) : t('title')}</h1>
          <p className="sub">{t('subtitle')}</p>
        </div>
        <div className="seg" role="tablist" aria-label={t('period')}>
          {PERIODS.map((period) => (
            <PendingLink key={period} href={dashboardHref({ ...filters, period })} role="tab" aria-selected={filters.period === period} className={filters.period === period ? 'on' : undefined}>
              {t(`periods.${period}`)}
            </PendingLink>
          ))}
        </div>
      </div>

      <div className="row" style={{ gap: 10 }}>
        {data && data.scope === 'company' && data.salespeople.length > 0 ? (
          <>
            <SalespersonMenu data={data} filters={filters} />
            <span className="vsep" />
          </>
        ) : null}
        <PendingLink href={dashboardHref({ ...filters, includeTest: !filters.includeTest })} className="row s m" style={{ gap: 8 }} role="switch" aria-checked={filters.includeTest}>
          <span className={`tg${filters.includeTest ? ' on' : ''}`} />
          {t('showTestQuotes')}
          {data && data.hiddenTestQuoteCount > 0 ? <span className="xs m3">({t('hiddenCount', { count: data.hiddenTestQuoteCount })})</span> : null}
        </PendingLink>
        <span className="sp" />
        {data ? (
          <span className="s m">
            {dayRange(data.periodStart, data.periodEnd)}
            {data.scope === 'own' ? ` · ${t('ownScope')}` : ''}
          </span>
        ) : null}
      </div>

      {!data ? (
        <div className="al er">
          <div className="t">{t('errorLoading')}</div>
        </div>
      ) : (
        <LoadingRegion>
          {/* The page's own gap, inside the region's wrapper. */}
          <div className="col" style={{ gap: 22 }}>
          <div className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)' }}>
            <div className="stat">
              <span className="s m">{t('openQuotes')}</span>
              <span className="v num">{data.kpis.openQuotes.count}</span>
              <span className="xs m">{t('openQuotesHint', { total: whole(data.kpis.openQuotes.total) })}</span>
            </div>
            <div className="stat" style={{ boxShadow: '-1px 0 0 var(--l1)' }}>
              <span className="s m">{t('won')}</span>
              <span className="v num">{whole(data.kpis.acceptedInPeriod.total)}</span>
              <span className="xs m">
                {t('wonHint', { won: data.winRate.accepted, lost: data.winRate.rejected })}
                {data.winRate.acceptedOverDecided === null
                  ? ''
                  : ` · ${t('winRate', { rate: format.number(data.winRate.acceptedOverDecided, { style: 'percent', maximumFractionDigits: 0 }) })}`}
              </span>
            </div>
            <div className="stat" style={{ boxShadow: '-1px 0 0 var(--l1)' }}>
              <span className="s m">{t('averageQuote')}</span>
              <span className="v num">{data.kpis.averageQuoteValue ? whole(data.kpis.averageQuoteValue) : '—'}</span>
              <span className="xs m">{data.kpis.averageQuoteValue ? t('averageHint', { count: data.kpis.averageQuoteSample }) : t('averageEmpty')}</span>
            </div>
            <div className="stat" style={{ boxShadow: '-1px 0 0 var(--l1)' }}>
              <span className="s m">{t('needsAttention')}</span>
              <span className="v num">{data.attention.staleDrafts.count}</span>
              <span className="xs m">{t('needsAttentionHint', { days: data.attention.staleAfterDays })}</span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.55fr 1fr', gap: 16 }}>
            <div className="card" style={{ padding: '20px 22px' }}>
              <div className="row" style={{ marginBottom: 18 }}>
                <h2 className="h3 sp">{t('overTime')}</h2>
                <span className="row xs m" style={{ gap: 12 }}>
                  {CHART_STATUSES.map((status) => (
                    <span key={status} className="row" style={{ gap: 6 }}>
                      <span className="dot" style={{ background: STATUS_COLOR[status] }} />
                      {tStatus(status)}
                    </span>
                  ))}
                </span>
              </div>
              <OverTimeChart data={data} />
            </div>
            <div className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="col">
                <h2 className="h3">{t('funnel')}</h2>
                <span className="xs m">{t('funnelHint')}</span>
              </div>
              {FUNNEL_STATUSES.map((status) => {
                const row = data.funnel[status]
                return (
                  <div key={status} className="col" style={{ gap: 6 }}>
                    <div className="row s">
                      <span className="sp">{tStatus(status)}</span>
                      <span className="num m">
                        {row.count} · {whole(row.total)}
                      </span>
                    </div>
                    <div style={{ height: 10, borderRadius: 5, background: 'var(--f1)' }}>
                      <div style={{ height: 10, width: `${(row.count / funnelMax) * 100}%`, borderRadius: 5, background: STATUS_COLOR[status] }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1.55fr 1fr', gap: 16 }}>
            <div className="col">
              <div className="row" style={{ marginBottom: 6 }}>
                <h2 className="h2 sp">
                  <Link href="/v2/quotes" className="row" style={{ gap: 6 }}>
                    {t('recentQuotes')}
                    <ChevronRight size={16} />
                  </Link>
                </h2>
              </div>
              <div className="lst">
                {data.recentQuotes.length === 0 ? <div className="lr s m">{t('recentEmpty')}</div> : null}
                {data.recentQuotes.map((quote) => (
                  <Link key={quote.id} href={quoteHref(quote)} className="lr" style={{ minHeight: 58 }}>
                    <span className="col sp" style={{ minWidth: 0 }}>
                      <span className="ell">{quote.customerName}</span>
                      <span className="xs m num">
                        {quote.reference} · V{quote.latestVersion}A{quote.alternative}
                      </span>
                    </span>
                    <span className="num s">{euro(quote.totalPrice)}</span>
                    <span style={{ width: 96, textAlign: 'right' }}>
                      <StatusBadge status={quote.status} />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
            <div className="col">
              <div className="row" style={{ marginBottom: 6 }}>
                <h2 className="h2 sp">{t('idleQuotes')}</h2>
                {data.attention.staleDrafts.count > data.attention.staleDrafts.quotes.length ? (
                  <span className="xs m">{t('moreCount', { count: data.attention.staleDrafts.count - data.attention.staleDrafts.quotes.length })}</span>
                ) : null}
              </div>
              <div className="lst">
                {data.attention.staleDrafts.quotes.length === 0 ? <div className="lr s m">{t('idleEmpty')}</div> : null}
                {data.attention.staleDrafts.quotes.map((quote) => (
                  <div key={quote.id} className="lr" style={{ minHeight: 58 }}>
                    <span className="col sp" style={{ minWidth: 0 }}>
                      <span className="ell">{quote.customerName}</span>
                      <span className="xs m num">
                        {quote.reference} · {t('idleDays', { days: Math.max(0, Math.floor((now.getTime() - Date.parse(quote.updatedAt)) / DAY_MS)) })}
                      </span>
                    </span>
                    <Link href={quoteHref(quote)} className="btn o sm">
                      {t('open')}
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
          </div>
        </LoadingRegion>
      )}
    </div>
  )
}
