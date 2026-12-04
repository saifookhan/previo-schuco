'use client'

import Link from 'next/link'
import { useFormatter, useNow, useTranslations } from 'next-intl'
import { Fragment, useMemo, useState } from 'react'

import { useAuth } from '@/hooks/use-auth'
import { useRouter } from '@/i18n/navigation'
import { showToast } from '@/lib/toast'
import {
  preferredVariant,
  quoteStatusSchema,
  quoteVariantCode,
  type CreateSalesQuoteRequest,
  type QuoteStatus,
  type QuoteSummary,
  type QuoteVariantRef,
  type SalesQuoteDetailResponse,
} from '@schuco/contracts'

import { ExportButton } from './export-button'
import { Check, ChevronDown, ChevronRight, Copy, File, Layers, More, Plus, Search, Sliders, Sort, Star, X } from './icons'
import { useEuro } from './format'
import { shownVariant, StatusBadge } from './status-badge'
import { useDismiss } from './use-dismiss'
import { useV2Crumbs } from './v2-shell'

type Tab = 'all' | 'favorites' | 'archived'
type SortKey = 'updated' | 'customer' | 'total'

/** Statuses offered as filter chips (Archiviata is the Archived tab's job). */
const FILTER_STATUSES = quoteStatusSchema.options.filter((status) => status !== 'archived')

const inTab = (quote: QuoteSummary, which: Tab) =>
  which === 'archived' ? quote.archivedAt !== null : quote.archivedAt === null && (which === 'all' || quote.variants.some((v) => v.isFavorite))

const editorHref = (quoteId: string, variant?: Pick<QuoteVariantRef, 'version' | 'alternative'>) =>
  variant ? `/v2/quotes/${quoteId}?version=${variant.version}&alternative=${variant.alternative}` : `/v2/quotes/${quoteId}`

const post = async (url: string, body: unknown): Promise<boolean> => {
  try {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    return response.ok
  } catch {
    return false
  }
}

const NewQuoteDialog = ({ onClose }: { onClose: () => void }) => {
  const t = useTranslations('v2.quotes')
  const router = useRouter()
  const [form, setForm] = useState({ reference: '', customerName: '', customerAddress: '', customerCity: '', projectLocation: '' })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const create = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!form.reference.trim() || !form.customerName.trim()) {
      setError(t('newRequired'))
      return
    }
    setSaving(true)
    setError(null)
    const orNull = (value: string) => value.trim() || null
    const body: CreateSalesQuoteRequest = {
      reference: form.reference.trim(),
      header: {
        customerName: form.customerName.trim(),
        customerFiscalCode: null,
        customerAddress: orNull(form.customerAddress),
        customerCity: orNull(form.customerCity),
        projectLocation: orNull(form.projectLocation),
      },
    }
    try {
      const response = await fetch('/api/sales-quotes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = (await response.json().catch(() => ({}))) as Partial<SalesQuoteDetailResponse> & { error?: string }
      if (!response.ok || !data.quote) {
        setError(data.error ? `${t('newFailed')}: ${data.error}` : t('newFailed'))
        return
      }
      router.push(editorHref(data.quote.id))
    } catch {
      setError(t('newFailed'))
    } finally {
      setSaving(false)
    }
  }

  const field = (key: keyof typeof form, required = false) => (
    <div className="fld">
      <label htmlFor={`v2-new-${key}`}>
        {t(`new.${key}`)}
        {required ? ' *' : ''}
      </label>
      <input id={`v2-new-${key}`} className="inp" value={form[key]} onChange={(event) => setForm((f) => ({ ...f, [key]: event.target.value }))} />
    </div>
  )

  return (
    <div className="scrim" onMouseDown={(event) => event.target === event.currentTarget && !saving && onClose()}>
      <form className="dlg" style={{ width: 480 }} role="dialog" aria-modal="true" aria-labelledby="v2-new-title" onSubmit={create}>
        <div className="dh">
          <h2 className="h2" id="v2-new-title">
            {t('newQuote')}
          </h2>
          <button type="button" className="btn g sm i" aria-label={t('close')} onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="db">
          {field('reference', true)}
          {field('customerName', true)}
          <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
            <div className="sp">{field('customerAddress')}</div>
            <div style={{ width: 160 }}>{field('customerCity')}</div>
          </div>
          {field('projectLocation')}
          {error ? <p className="s" style={{ color: 'var(--er)', margin: 0 }}>{error}</p> : null}
        </div>
        <div className="df">
          <button type="button" className="btn o" onClick={onClose} disabled={saving}>
            {t('cancel')}
          </button>
          <button type="submit" className="btn p" disabled={saving}>
            {t('create')}
          </button>
        </div>
      </form>
    </div>
  )
}

/** Versions down the side, alternatives across; an empty cell under a variant copies it into that version. */
const VariantGrid = ({ quote, onChanged }: { quote: QuoteSummary; onChanged: () => void }) => {
  const t = useTranslations('v2.quotes')
  const euro = useEuro()
  const [busy, setBusy] = useState(false)
  const versions = [...new Set(quote.variants.map((v) => v.version))].sort((a, b) => a - b)
  const alternatives = [...new Set(quote.variants.map((v) => v.alternative))].sort((a, b) => a - b)
  const at = (version: number, alternative: number) => quote.variants.find((v) => v.version === version && v.alternative === alternative)
  const altLabel = (alternative: number) => quote.variants.find((v) => v.alternative === alternative && v.label)?.label

  const toggleFavorite = async (variant: QuoteVariantRef) => {
    if (await post(`/api/sales-quotes/${quote.id}/versions/${variant.id}/favorite`, { favorite: !variant.isFavorite })) onChanged()
    else showToast(t('actionFailed'), 'error')
  }
  // Only one variant is preferred: the one marked, else the most recent. The dashboard counts it.
  const preferredId = preferredVariant(quote.variants)?.id
  const makePreferred = async (variant: QuoteVariantRef) => {
    setBusy(true)
    if (await post(`/api/sales-quotes/${quote.id}/versions/${variant.id}/final`, {})) onChanged()
    else showToast(t('actionFailed'), 'error')
    setBusy(false)
  }
  const copyDown = async (from: QuoteVariantRef) => {
    setBusy(true)
    if (await post(`/api/sales-quotes/${quote.id}/versions/${from.id}/promote`, {})) onChanged()
    else showToast(t('actionFailed'), 'error')
    setBusy(false)
  }

  return (
    <div style={{ margin: '0 0 12px 56px', padding: '14px 16px 16px', borderRadius: 14, background: 'var(--raise)', boxShadow: 'inset 0 0 0 1px var(--l1)' }}>
      <div className="row" style={{ marginBottom: 10 }}>
        <span className="s">{t('variantsSummary', { variants: quote.variants.length, versions: versions.length, alternatives: alternatives.length })}</span>
        <span className="sp" />
        <span className="xs m">{t('variantsHint')}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `28px repeat(${alternatives.length},1fr)`, gap: 8, alignItems: 'stretch' }}>
        <span />
        {alternatives.map((alternative) => (
          <span key={alternative} className="xs m">
            A{alternative}
            {altLabel(alternative) ? ` · ${altLabel(alternative)}` : ''}
          </span>
        ))}
        {versions.map((version) => (
          <Fragment key={version}>
            <span className="xs m" style={{ alignSelf: 'center' }}>
              V{version}
            </span>
            {alternatives.map((alternative) => {
              const variant = at(version, alternative)
              if (!variant) {
                // The server copies a variant only into the next version of the same alternative.
                const above = at(version - 1, alternative)
                return (
                  <div key={alternative} className="v2-empty-cell" style={{ borderRadius: 12, boxShadow: 'inset 0 0 0 1px var(--l1)', background: 'var(--raise)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg3)', fontSize: 12, minHeight: 96 }}>
                    <span className="v2-empty-label">{t('empty')}</span>
                    {above ? (
                      <button type="button" className="btn o sm v2-copy" disabled={busy} onClick={() => void copyDown(above)}>
                        <Copy size={14} />
                        {t('copyHere', { code: quoteVariantCode(above.version, above.alternative) })}
                      </button>
                    ) : null}
                  </div>
                )
              }
              return (
                <div key={alternative} className="v2-cell" style={{ boxShadow: variant.id === preferredId ? 'var(--sh2)' : 'var(--sh1)', borderRadius: 12, padding: '10px 12px', background: 'var(--bg)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="row" style={{ gap: 6 }}>
                    <b className="num" style={{ fontWeight: 500 }}>
                      {quoteVariantCode(variant.version, variant.alternative)}
                    </b>
                    {variant.label ? <span className="xs m ell">{variant.label}</span> : null}
                    <span className="sp" />
                    {variant.id === preferredId && variant.isFinal ? (
                      <span className="bd dk" style={{ height: 18, fontSize: 10, padding: '0 7px' }}>
                        {t('final')}
                      </span>
                    ) : variant.id === preferredId ? (
                      // Preferred only because it is the most recent: a click keeps it, so a newer version does not take over.
                      <button
                        type="button"
                        className="bd dk"
                        disabled={busy}
                        title={t('pinPreferred')}
                        style={{ height: 18, fontSize: 10, padding: '0 7px', border: 0, cursor: 'pointer' }}
                        onClick={() => void makePreferred(variant)}
                      >
                        {t('final')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="chtog"
                        disabled={busy}
                        title={t('makePreferredTitle', { code: quoteVariantCode(variant.version, variant.alternative) })}
                        style={{ color: 'var(--ac)', fontSize: 11 }}
                        onClick={() => void makePreferred(variant)}
                      >
                        {t('makePreferred')}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn g xs i"
                      aria-label={variant.isFavorite ? t('unfavorite') : t('favorite')}
                      aria-pressed={variant.isFavorite}
                      style={{ color: variant.isFavorite ? 'var(--ac)' : 'var(--fg3)', width: 20, height: 20 }}
                      onClick={() => void toggleFavorite(variant)}
                    >
                      <Star size={14} fill={variant.isFavorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <div className="row" style={{ gap: 8 }}>
                    <span className="num s">{euro(variant.totalPrice)}</span>
                    <Link href={editorHref(quote.id, variant)} className="row xs v2-open" style={{ gap: 4, color: 'var(--ac)', marginLeft: 'auto' }}>
                      {t('open')}
                      <ChevronRight size={12} strokeWidth={2} />
                    </Link>
                  </div>
                  <span>
                    <StatusBadge status={variant.status} />
                  </span>
                </div>
              )
            })}
          </Fragment>
        ))}
      </div>
    </div>
  )
}

const RowMenu = ({ quote, onChanged }: { quote: QuoteSummary; onChanged: () => void }) => {
  const t = useTranslations('v2.quotes')
  const { hasRole } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, () => setOpen(false))
  const mayArchive = hasRole('company-admin', 'super-admin')

  const archive = async (archived: boolean) => {
    setOpen(false)
    if (await post(`/api/sales-quotes/${quote.id}/archive`, { archived })) {
      showToast(archived ? t('archived') : t('restored'))
      onChanged()
    } else showToast(t('actionFailed'), 'error')
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="btn g xs i" aria-label={t('more')} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <More size={16} />
      </button>
      {open ? (
        <div className="menu" role="menu" style={{ position: 'absolute', right: 0, top: 32, zIndex: 10 }}>
          <Link href={editorHref(quote.id)} className="mi" role="menuitem">
            <File size={16} />
            {t('open')}
          </Link>
          {mayArchive ? (
            <button type="button" role="menuitem" className="mi" style={{ width: '100%', border: 0, background: 'none', cursor: 'pointer' }} onClick={() => void archive(!quote.archivedAt)}>
              <Layers size={16} />
              {quote.archivedAt ? t('restore') : t('archive')}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/** Quotes list from the client's design: tabs, search, status chips, and each quote's variants grid. */
export const V2QuotesList = ({ quotes, loadFailed }: { quotes: QuoteSummary[]; loadFailed: boolean }) => {
  const t = useTranslations('v2.quotes')
  const tStatus = useTranslations('quotes.statusValue')
  const format = useFormatter()
  const now = useNow({ updateInterval: 60_000 })
  const euro = useEuro()
  const router = useRouter()
  const { can } = useAuth()
  const [tab, setTab] = useState<Tab>('all')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<QuoteStatus | null>(null)
  const [showFilters, setShowFilters] = useState(true)
  const [sort, setSort] = useState<SortKey>('updated')
  const [sortOpen, setSortOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const sortRef = useDismiss(sortOpen, () => setSortOpen(false))
  useV2Crumbs([{ label: t('title') }])

  const counts = { all: quotes.filter((q) => inTab(q, 'all')).length, favorites: quotes.filter((q) => inTab(q, 'favorites')).length }

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return quotes
      .filter((quote) => inTab(quote, tab))
      .filter((quote) => !needle || [quote.reference, quote.customerName, quote.projectLocation ?? ''].some((text) => text.toLowerCase().includes(needle)))
      .filter((quote) => !status || shownVariant(quote.variants)?.status === status)
      .sort((a, b) => {
        if (sort === 'customer') return a.customerName.localeCompare(b.customerName)
        if (sort === 'total') return Number(shownVariant(b.variants)?.totalPrice ?? b.totalPrice) - Number(shownVariant(a.variants)?.totalPrice ?? a.totalPrice)
        return b.updatedAt.localeCompare(a.updatedAt)
      })
  }, [quotes, tab, query, status, sort])

  const refresh = () => router.refresh()

  return (
    <div className="page">
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <div className="col sp">
          <h1 className="h1">{t('title')}</h1>
        </div>
        {/* Not offered with nothing listed: the file would be empty, and the download link would save the error. */}
        {quotes.length > 0 ? <ExportButton href="/api/sales-quotes/export" label={t('exportAll')} /> : null}
      </div>

      <div className="tabs" role="tablist">
        {(['all', 'favorites', 'archived'] as const).map((which) => (
          <button
            key={which}
            type="button"
            role="tab"
            aria-selected={tab === which}
            className={`tab${tab === which ? ' on' : ''}`}
            style={{ border: 0, background: 'none', cursor: 'pointer' }}
            onClick={() => setTab(which)}
          >
            <span>
              {t(`tab.${which}`)}
              {which !== 'archived' ? <span className="ct">{counts[which]}</span> : null}
            </span>
          </button>
        ))}
        <span className="sp" />
        {can('quote.edit') ? (
          <button type="button" className="btn p" onClick={() => setCreating(true)}>
            <Plus size={16} />
            {t('newQuote')}
          </button>
        ) : null}
      </div>

      <div className="row" style={{ gap: 10 }}>
        <label className="search">
          <Search size={18} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
            style={{ flex: 1, border: 0, outline: 0, background: 'none', font: 'inherit', color: 'var(--fg)', minWidth: 0 }}
          />
        </label>
        <button type="button" className="fb tall" aria-pressed={showFilters} onClick={() => setShowFilters((value) => !value)}>
          <Sliders size={17} />
          {t('filters')}
        </button>
        <div ref={sortRef} style={{ position: 'relative' }}>
          <button type="button" className="fb sq" aria-label={t('sort')} aria-haspopup="menu" aria-expanded={sortOpen} onClick={() => setSortOpen((value) => !value)}>
            <Sort size={18} />
          </button>
          {sortOpen ? (
            <div className="menu" role="menu" style={{ position: 'absolute', right: 0, top: 54, zIndex: 10 }}>
              {(['updated', 'customer', 'total'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="menuitemradio"
                  aria-checked={sort === key}
                  className={`mi${sort === key ? ' on' : ''}`}
                  style={{ width: '100%', border: 0, background: sort === key ? undefined : 'none', cursor: 'pointer' }}
                  onClick={() => {
                    setSort(key)
                    setSortOpen(false)
                  }}
                >
                  {t(`sortBy.${key}`)}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {showFilters ? (
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <span className="fb" style={{ cursor: 'default' }}>
            <Layers size={16} />
            {t('status')}
            <ChevronDown size={14} />
          </span>
          <span className="vsep" />
          {FILTER_STATUSES.map((value) => (
            <button key={value} type="button" className={`fb${status === value ? ' on' : ''}`} aria-pressed={status === value} onClick={() => setStatus(status === value ? null : value)}>
              {status === value ? <Check size={14} /> : null}
              {tStatus(value)}
            </button>
          ))}
        </div>
      ) : null}

      {loadFailed ? (
        <div className="al er">
          <span className="t">
            <b>{t('loadFailed')}</b>
          </span>
        </div>
      ) : null}

      <div className="lst">
        <div className="lr hd">
          <span style={{ width: 28 }} />
          <span style={{ width: 40 }} />
          <span className="sp">{t('col.customer')}</span>
          <span style={{ width: 56 }}>{t('col.variant')}</span>
          <span style={{ width: 104, textAlign: 'right' }}>{t('col.total')}</span>
          <span style={{ width: 128 }}>{t('col.status')}</span>
          <span style={{ width: 56 }} />
        </div>
        {rows.length === 0 && !loadFailed ? (
          <div className="col" style={{ alignItems: 'center', gap: 6, padding: '56px 0', color: 'var(--fg2)' }}>
            <File size={22} />
            <span className="s">{query || status || tab !== 'all' ? t('noMatches') : t('emptyList')}</span>
          </div>
        ) : null}
        {rows.map((quote) => {
          const shown = shownVariant(quote.variants)
          const isOpen = expanded === quote.id
          const others = quote.variants.length - 1
          return (
            <Fragment key={quote.id}>
              <div className="lr" style={isOpen ? { borderBottom: 0 } : undefined}>
                <button
                  type="button"
                  className="btn g xs i"
                  aria-expanded={isOpen}
                  aria-label={t('showVariants', { reference: quote.reference })}
                  onClick={() => setExpanded(isOpen ? null : quote.id)}
                >
                  {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                </button>
                <span className="th">
                  <File size={18} />
                </span>
                <Link href={editorHref(quote.id, shown)} className="col sp" style={{ minWidth: 0 }}>
                  <span className="ttl ell">{quote.customerName}</span>
                  <span className="s m ell num">
                    {[quote.reference, quote.projectLocation, format.relativeTime(new Date(quote.updatedAt), now)].filter(Boolean).join(' · ')}
                  </span>
                </Link>
                <span className="s num m" style={{ width: 56, whiteSpace: 'nowrap' }}>
                  {shown ? quoteVariantCode(shown.version, shown.alternative) : '—'}
                  {others > 0 ? <span className="m3"> +{others}</span> : null}
                </span>
                <span className="num" style={{ width: 104, textAlign: 'right' }}>
                  {euro(shown?.totalPrice ?? quote.totalPrice)}
                </span>
                <span style={{ width: 128 }}>{shown ? <StatusBadge status={shown.status} /> : null}</span>
                <span className="row" style={{ gap: 0, width: 56 }}>
                  <span className="btn g xs i" aria-hidden="true" style={{ color: quote.variants.some((v) => v.isFavorite) ? 'var(--ac)' : 'var(--fg3)', cursor: 'default' }}>
                    <Star size={16} fill={quote.variants.some((v) => v.isFavorite) ? 'currentColor' : 'none'} />
                  </span>
                  <RowMenu quote={quote} onChanged={refresh} />
                </span>
              </div>
              {isOpen ? <VariantGrid quote={quote} onChanged={refresh} /> : null}
            </Fragment>
          )
        })}
      </div>
      {creating ? <NewQuoteDialog onClose={() => setCreating(false)} /> : null}
    </div>
  )
}
