'use client'

import { useFormatter, useNow, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { useRecordHistory } from '@/components/record-history'
import type { AdminUsersListResponse, AuditLogEntry, UsersListResponse } from '@schuco/contracts'

import { initials } from '../format'
import { ChevronDown } from '../icons'
import { filterLabel, RadioMenu } from '../radio-menu'

type Option = { id: string; name: string }
/** A person for the Who menu; `companyId` only on the platform log, where the Company filter narrows the menu. */
type Person = { value: string; name: string; companyId?: string }

/** The design's chips and the record types each one shows (every `resourceType` the API writes is in one of them). */
const KINDS = [
  { key: 'quotes', types: 'quote' },
  { key: 'families', types: 'product_family' },
  { key: 'users', types: 'user' },
  { key: 'company', types: 'company,business_unit' },
  { key: 'roles', types: 'role,role_permissions' },
] as const

const PERIODS = { last7: 7, last30: 30, last90: 90 } as const

/** Noon of the calendar day `offset` days from `date`, in local time: never off by a day across a DST change. */
const dayFrom = (date: Date, offset: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset, 12)

/** Skeleton rows of the list, for the first load here and in the route's loading.tsx. */
export const AuditRowsSkeleton = () => (
  <div className="lst" aria-busy="true">
    {[0, 1, 2, 3, 4].map((row) => (
      <div key={row} className="lr">
        <span className="sk" style={{ width: 60 }} />
        <span className="sk" style={{ width: 26, height: 26, borderRadius: '50%' }} />
        <span className="sk sp" />
      </div>
    ))}
  </div>
)
type Period = keyof typeof PERIODS

/** A metadata value on one line: text as is, anything else as compact JSON. */
const valueText = (value: unknown): string => (typeof value === 'string' ? value : (JSON.stringify(value) ?? '—'))

/** The details under an opened entry: its metadata, one row per key, and the request it came from. */
const Details = ({ entry }: { entry: AuditLogEntry }) => {
  const t = useTranslations('v2.settings.audit')
  const ta = useTranslations('auditLog')
  const meta = entry.metadata && typeof entry.metadata === 'object' && !Array.isArray(entry.metadata) ? Object.entries(entry.metadata) : []
  const rows: [string, string][] = meta.map(([key, value]): [string, string] => [key, valueText(value)])
  // Which record: many entries (a quote saved, a user edited) carry nothing else that names it.
  if (entry.resourceId) rows.unshift([ta('resource'), entry.resourceId])
  if (entry.requestId) rows.push([ta('requestId'), entry.requestId])
  if (entry.jobId) rows.push([ta('jobId'), entry.jobId])
  return (
    <div
      style={{
        // Under the sentence on wide screens; full width on a phone.
        margin: '0 8px 12px min(132px, 12%)',
        padding: '12px 14px',
        borderRadius: 12,
        background: 'var(--raise)',
        boxShadow: 'inset 0 0 0 1px var(--l1)',
        display: 'grid',
        gridTemplateColumns: 'minmax(72px, 140px) minmax(0, 1fr)',
        rowGap: 6,
        columnGap: 12,
        fontSize: 13,
      }}
    >
      {rows.length === 0 ? <span className="m" style={{ gridColumn: '1 / -1' }}>{t('noDetails')}</span> : null}
      {rows.map(([key, value]) => (
        <div key={key} style={{ display: 'contents' }}>
          <span className="m">{key}</span>
          <span className="num" style={{ overflowWrap: 'anywhere' }}>
            {value}
          </span>
        </div>
      ))}
    </div>
  )
}

/** The design's Settings → Audit log: the company's changes, newest first, narrowed by person, period and record type. */
export const V2Audit = ({
  header,
  companies,
  companiesFailed = false,
}: {
  /** The page's title (the Settings tabs, or the admin portal's heading). */
  header: React.ReactNode
  /** Super-admin across the platform: every company's entries, with a Company filter and column. */
  companies?: Option[]
  /** The companies couldn't be loaded: the Company filter is missing, and the page says so. */
  companiesFailed?: boolean
}) => {
  const t = useTranslations('v2.settings.audit')
  const ta = useTranslations('auditLog')
  const th = useTranslations('recordHistory')
  const tl = useTranslations('loading')
  const format = useFormatter()
  const now = useNow({ updateInterval: 60_000 })
  const [actor, setActor] = useState<string | null>(null)
  const [kind, setKind] = useState<string | null>(null)
  const [users, setUsers] = useState<Person[]>([])
  // The start is fixed when the period is picked, so the query (and the list) doesn't change every minute.
  const [period, setPeriod] = useState<{ key: Period; from: string } | null>(null)
  const [open, setOpen] = useState<Set<string>>(new Set())
  // Everyone seen so far, so the Who menu keeps its choices while it filters the list down to one person.
  const [people, setPeople] = useState<Map<string, Person>>(new Map())

  const [companyId, setCompanyId] = useState<string | null>(null)
  const platform = companies !== undefined
  const params = new URLSearchParams({ scope: platform ? 'platform' : 'company' })
  if (companyId) params.set('companyId', companyId)
  if (kind) params.set('resourceType', kind)
  if (actor) params.set('actorUserId', actor)
  if (period) params.set('from', period.from)
  const { entries, nextCursor, loading, error, load, describe, who } = useRecordHistory({ endpoint: `/api/audit-log?${params}`, enabled: true })

  // The users for the Who menu (the company's, or the platform's); if they can't be loaded, it has everyone seen in the list.
  useEffect(() => {
    let cancelled = false
    const load = platform
      ? fetch('/api/admin/users', { cache: 'no-store' })
          .then((response) => (response.ok ? (response.json() as Promise<AdminUsersListResponse>) : null))
          .then((data) => data?.users.map((user): Person => ({ value: user.id, name: user.name?.trim() || user.email, companyId: user.company.id })))
      : fetch('/api/users', { cache: 'no-store' })
          .then((response) => (response.ok ? (response.json() as Promise<UsersListResponse>) : null))
          .then((data) => data?.users.map((user): Person => ({ value: user.id, name: user.name?.trim() || user.email })))
    load
      .then((people) => {
        if (!cancelled && people) setUsers(people)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [platform])

  useEffect(() => {
    setPeople((current) => {
      const fresh = entries.filter((entry) => entry.actor && !current.has(entry.actor.id))
      if (fresh.length === 0) return current
      const next = new Map(current)
      for (const entry of fresh) next.set(entry.actor!.id, { value: entry.actor!.id, name: who(entry), companyId: entry.company.id })
      return next
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `who` only reads translations
  }, [entries])

  const pick = (apply: () => void) => {
    apply()
    setOpen(new Set())
  }
  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const dayOf = (date: Date) => format.dateTime(date, { dateStyle: 'long' })
  const today = dayOf(now)
  const yesterday = dayOf(dayFrom(now, -1))
  /** "15:02" today, "Yesterday", or the short date: the design's time column. */
  const when = (createdAt: string) => {
    const date = new Date(createdAt)
    const day = dayOf(date)
    if (day === today) return format.dateTime(date, { hour: '2-digit', minute: '2-digit' })
    if (day === yesterday) return t('yesterday')
    return format.dateTime(date, { dateStyle: 'short' })
  }
  const typeLabel = (type: string) => (ta.has(`resourceTypes.${type}`) ? ta(`resourceTypes.${type}`) : type)
  // With a company picked: its users, and whoever has entries in it (a super-admin acting for it).
  const inCompany = (person: Person) => !companyId || person.companyId === companyId || person.value === actor
  const companyName = (id: string | undefined) => companies?.find((company) => company.id === id)?.name
  const peopleOptions = [...new Map([...people, ...users.map((user): [string, Person] => [user.value, user])]).values()]
    .filter(inCompany)
    // On the platform log the company tells apart two people with the same name.
    .map((person) => ({ value: person.value, name: platform && !companyId && companyName(person.companyId) ? `${person.name} · ${companyName(person.companyId)}` : person.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const actorName = actor ? peopleOptions.find((option) => option.value === actor)?.name : undefined

  return (
    <div className="page">
      {header}
      {companiesFailed ? (
        <div className="al wa">
          <div className="t">{ta('companiesFailed')}</div>
        </div>
      ) : null}
      <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
        {companies && companies.length > 0 ? (
          <RadioMenu<string | null>
            className={`fb${companyId ? ' on' : ''}`}
            label={filterLabel(companies.find((company) => company.id === companyId)?.name ?? ta('company'))}
            options={[{ value: null, name: ta('allCompanies') }, ...companies.map((company) => ({ value: company.id, name: company.name }))]}
            value={companyId}
            onChange={(value) =>
              pick(() => {
                setCompanyId(value)
                // Someone from another company would leave the list empty with nothing to say why.
                setActor(null)
              })
            }
          />
        ) : null}
        <RadioMenu<string | null>
          className={`fb${actor ? ' on' : ''}`}
          label={filterLabel(actorName ?? t('who'))}
          options={[{ value: null, name: t('everyone') }, ...peopleOptions]}
          value={actor}
          onChange={(value) => pick(() => setActor(value))}
        />
        <RadioMenu<Period | null>
          className={`fb${period ? ' on' : ''}`}
          label={filterLabel(t(period?.key ?? 'anyTime'))}
          options={[{ value: null, name: t('anyTime') }, ...(Object.keys(PERIODS) as Period[]).map((key) => ({ value: key, name: t(key) }))]}
          value={period?.key ?? null}
          onChange={(key) => pick(() => setPeriod(key ? { key, from: dayFrom(new Date(), -PERIODS[key]).toISOString() } : null))}
        />
      </div>
      <div className="row" style={{ gap: 10, flexWrap: 'wrap' }} role="group">
        {[{ key: 'all', types: null }, ...KINDS].map((item) => (
          <button
            key={item.key}
            type="button"
            className={`fb${kind === item.types ? ' on' : ''}`}
            aria-pressed={kind === item.types}
            style={{ cursor: 'pointer' }}
            onClick={() => pick(() => setKind(item.types))}
          >
            {t(item.key)}
          </button>
        ))}
      </div>

      {error ? (
        <div className="al er row" style={{ gap: 12 }}>
          <div className="t sp">{ta('errorLoading')}</div>
          <button type="button" className="btn o sm" onClick={() => void load()}>
            {t('retry')}
          </button>
        </div>
      ) : null}
      {!error && !loading && entries.length === 0 ? <div className="s m">{ta('empty')}</div> : null}
      {loading && entries.length === 0 ? <AuditRowsSkeleton /> : null}
      {/* After a failed reload the rows are the previous filter's: hidden rather than shown as if they matched. */}
      {entries.length > 0 && !error ? (
        <ol className="lst" style={{ margin: 0, padding: 0, listStyle: 'none', opacity: loading && !nextCursor ? 0.6 : 1 }} aria-busy={loading}>
          {entries.map((entry) => {
            const isOpen = open.has(entry.id)
            const letters = entry.actorType !== 'system' && entry.actor?.name ? initials(entry.actor.name) : '·'
            // Someone from another company (e.g. the platform administrator acting for it), not one of its own people.
            const via = entry.actorCompany && entry.actorCompany.id !== entry.company.id ? entry.actorCompany.name : null
            return (
              <li key={entry.id}>
                <div className="lr">
                  <time
                    className="s m num"
                    dateTime={entry.createdAt}
                    title={format.dateTime(new Date(entry.createdAt), { dateStyle: 'medium', timeStyle: 'short' })}
                    style={{ width: 84, flex: 'none' }}
                  >
                    {when(entry.createdAt)}
                  </time>
                  <span className="av sm g" aria-hidden>
                    {letters}
                  </span>
                  <span className="sp" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    {who(entry)}
                    {via ? <span className="xs m"> ({ta('viaCompany', { name: via })})</span> : null} <span className="m">· {describe(entry)}</span>
                  </span>
                  {platform ? <span className="s m ell c-co">{entry.company.name ?? entry.company.id.slice(0, 8)}</span> : null}
                  {/* A fixed column, so the company names line up whatever the badge's length. */}
                  <span className="c-type">
                    <span className="bd">{typeLabel(entry.resourceType)}</span>
                  </span>
                  <button
                    type="button"
                    className="btn g xs i"
                    aria-expanded={isOpen}
                    aria-label={isOpen ? t('collapse') : t('expand')}
                    onClick={() => toggle(entry.id)}
                  >
                    <ChevronDown size={15} style={{ transform: isOpen ? 'rotate(180deg)' : undefined }} />
                  </button>
                </div>
                {isOpen ? <Details entry={entry} /> : null}
              </li>
            )
          })}
        </ol>
      ) : null}
      {nextCursor && !error ? (
        <button type="button" className="btn o sm" style={{ alignSelf: 'center' }} disabled={loading} onClick={() => void load(nextCursor)}>
          {loading ? tl('loading') : th('loadMore')}
        </button>
      ) : null}
    </div>
  )
}
