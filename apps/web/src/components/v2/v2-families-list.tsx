'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { ProductFamilyCreateButton } from '@/components/product-family-create-button'
import { ProductFamilyUploadButton } from '@/components/product-family-upload-button'
import { LoadingRegion, LoadingRegionProvider } from '@/components/ui/loading-region'
import { PendingLink } from '@/components/ui/pending-link'
import { useProductFamilyFilters } from '@/components/use-product-family-filters'
import { useAuth } from '@/hooks/use-auth'
import { useRouter } from '@/i18n/navigation'
import { showToast } from '@/lib/toast'
import type { ProductFamilySummary } from '@/types/product-family'
import {
  EMPTY_PRODUCT_FAMILY_FILTERS,
  PRODUCT_FAMILY_SORTS,
  PRODUCT_FAMILY_VALIDITY_FILTERS,
  priceValidityStatus,
  type ProductFamilyFilters,
} from '@schuco/contracts'

import { Box, ChevronDown, Link as LinkIcon, More, Plus, Search, Sliders, Sort, Star, Upload, X } from './icons'
import { useDismiss } from './use-dismiss'
import { V2Dialog } from './quote-editor/v2-dialogs'
import { dayText, ValidityBadge } from './validity-badge'
import { useV2Crumbs } from './v2-shell'

/** The families' pages in the current app until the design's detail page exists. */
const familyHref = (id: string) => `/app/product-families/${id}`

/** Category chips shown next to the Category menu; the menu lists them all. */
const QUICK_CATEGORIES = 5

type SelectKey = 'brand' | 'status' | 'validity' | 'priceList' | 'invoicing' | 'library' | 'owner' | 'discount'
type DateKey = 'validOn' | 'updatedFrom' | 'updatedTo'

/** A button with a menu under it, closed by a click outside or Escape. */
const MenuButton = ({
  label,
  className,
  children,
  align = 'left',
}: {
  label: React.ReactNode
  className: string
  children: (close: () => void) => React.ReactNode
  align?: 'left' | 'right'
}) => {
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, () => setOpen(false))
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className={className} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {label}
      </button>
      {open ? (
        <div className="menu" role="menu" style={{ position: 'absolute', top: 'calc(100% + 6px)', [align]: 0, zIndex: 5, maxHeight: 360, overflow: 'auto' }}>
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  )
}

const RowMenu = ({ family, own }: { family: ProductFamilySummary; own: boolean }) => {
  const t = useTranslations('v2.families')
  const { can, hasRole } = useAuth()
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const post = async (path: string, body: unknown, failed: string) => {
    setBusy(true)
    try {
      const response = await fetch(`/api/product-families/${family.id}/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!response.ok) showToast(failed, 'error')
      else router.refresh()
      return response.ok
    } catch {
      showToast(failed, 'error')
      return false
    } finally {
      setBusy(false)
    }
  }
  const archived = Boolean(family.archivedAt)
  // Company admins archive their own company's families; the API also wants catalog.edit.
  const canArchive = own && can('catalog.edit') && hasRole('company-admin', 'super-admin')
  const item = (label: string, action: () => void, danger = false) => (
    <button type="button" role="menuitem" className={`mi${danger ? ' dg' : ''}`} disabled={busy} style={{ width: '100%', border: 0, background: 'none' }} onClick={action}>
      {label}
    </button>
  )
  return (
    <>
    <MenuButton label={<More size={16} />} className="btn g xs i" align="right">
      {(close) => (
        <div style={{ width: 220 }} aria-label={t('familyActions', { name: family.name })}>
          <Link href={familyHref(family.id)} role="menuitem" className="mi" onClick={close}>
            {t('open')}
          </Link>
          <a href={familyHref(family.id)} target="_blank" rel="noopener noreferrer" role="menuitem" className="mi" onClick={close}>
            {t('openNewTab')}
          </a>
          {can('catalog.edit')
            ? item(family.isFavorite ? t('unfavorite') : t('favorite'), () => {
                close()
                void post('favorite', { favorite: !family.isFavorite }, t('favoriteFailed'))
              })
            : null}
          {canArchive ? (
            <>
              <div className="msep" />
              {item(
                archived ? t('restore') : t('archive'),
                () => {
                  close()
                  setConfirming(true)
                },
                !archived,
              )}
            </>
          ) : null}
        </div>
      )}
    </MenuButton>
    {confirming ? (
      <V2Dialog
        title={archived ? t('restoreConfirmTitle') : t('archiveConfirmTitle')}
        width={440}
        onClose={() => !busy && setConfirming(false)}
        footer={
          <>
            <button type="button" className="btn o" disabled={busy} onClick={() => setConfirming(false)}>
              {t('cancel')}
            </button>
            <button
              type="button"
              className={`btn ${archived ? 'p' : 'd'}`}
              disabled={busy}
              onClick={() => void post('archive', { archived: !archived }, t('archiveFailed')).then((ok) => ok && setConfirming(false))}
            >
              {archived ? t('restore') : t('archive')}
            </button>
          </>
        }
      >
        <p className="s m">{archived ? t('restoreConfirm', { name: family.name }) : t('archiveConfirm', { name: family.name })}</p>
      </V2Dialog>
    ) : null}
    </>
  )
}

const FiltersBar = ({
  filters: fromUrl,
  tab,
  categories,
  brands,
  owners,
}: {
  filters: ProductFamilyFilters
  tab: 'own' | 'shared'
  categories: string[]
  brands: string[]
  owners: string[]
}) => {
  const t = useTranslations('v2.families')
  const tf = useTranslations('productFamilyFilters')
  const { can } = useAuth()
  const { filters, q, setQ, apply, set } = useProductFamilyFilters({ filters: fromUrl, tab, basePath: '/v2/product-families' })

  const yesNo = (yes: string, no: string) => [
    { value: yes, label: tf('yes') },
    { value: no, label: tf('no') },
  ]
  const OPTIONS: Record<SelectKey, { value: string; label: string }[]> = {
    brand: brands.map((value) => ({ value, label: value })),
    status: [
      { value: 'published', label: tf('statusPublished') },
      { value: 'draft', label: tf('statusDraft') },
    ],
    validity: PRODUCT_FAMILY_VALIDITY_FILTERS.map((value) => ({ value, label: tf(`validityOptions.${value}`) })),
    priceList: yesNo('with', 'without'),
    invoicing: yesNo('ready', 'notReady'),
    library: yesNo('in', 'out'),
    owner: owners.map((value) => ({ value, label: value })),
    discount: [
      { value: 'with', label: tf('discountWith') },
      { value: 'without', label: tf('discountWithout') },
    ],
  }
  const LABELS: Record<SelectKey | DateKey, string> = {
    brand: tf('brand'),
    status: tf('status'),
    validity: tf('validity'),
    priceList: tf('priceList'),
    invoicing: tf('invoicing'),
    library: tf('library'),
    owner: tf('owner'),
    discount: tf('discount'),
    validOn: tf('validOn'),
    updatedFrom: tf('updatedFrom'),
    updatedTo: tf('updatedTo'),
  }
  // Only library managers are ever sent families out of the library; owner and discount only make sense when shared.
  const selects: SelectKey[] = ['brand', 'status', 'validity', 'priceList', 'invoicing', ...(can('catalog.share') ? (['library'] as const) : []), ...(tab === 'shared' ? (['owner', 'discount'] as const) : [])]

  const select = (key: SelectKey) => (
    <div key={key} className="fld">
      <label className="lbl" htmlFor={`v2-pf-${key}`}>
        {LABELS[key]}
      </label>
      <select id={`v2-pf-${key}`} className="inp" value={filters[key]} onChange={(event) => set(key, event.target.value as ProductFamilyFilters[SelectKey])}>
        <option value="">{tf('all')}</option>
        {/* A value from the URL that no family has any more (old link) stays visible, so it can be undone. */}
        {filters[key] && !OPTIONS[key].some((option) => option.value === filters[key]) ? <option value={filters[key]}>{filters[key]}</option> : null}
        {OPTIONS[key].map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
  const dateInput = (key: DateKey, range?: { min?: string; max?: string }) => (
    <div key={key} className="fld">
      <label className="lbl" htmlFor={`v2-pf-${key}`}>
        {LABELS[key]}
      </label>
      <input id={`v2-pf-${key}`} type="date" className="inp" min={range?.min || undefined} max={range?.max || undefined} value={filters[key]} onChange={(event) => set(key, event.target.value)} />
    </div>
  )
  const checkbox = (key: 'latestOnly' | 'favorites' | 'archived', label: string) => (
    <label key={key} className="row s" style={{ gap: 8, alignSelf: 'end', height: 40 }}>
      <input type="checkbox" checked={filters[key]} onChange={(event) => set(key, event.target.checked)} />
      {label}
    </label>
  )

  // The active filters as the design's dark chips; each one's × removes it.
  const chips: { key: keyof ProductFamilyFilters; label: string; value: string }[] = [
    ...(filters.category ? [{ key: 'category' as const, label: tf('category'), value: filters.category }] : []),
    ...selects.flatMap((key) =>
      filters[key] ? [{ key, label: LABELS[key], value: OPTIONS[key].find((option) => option.value === filters[key])?.label ?? filters[key] }] : [],
    ),
    ...(['validOn', 'updatedFrom', 'updatedTo'] as const).flatMap((key) => (filters[key] ? [{ key, label: LABELS[key], value: dayText(filters[key]) }] : [])),
    ...(['latestOnly', 'favorites', 'archived'] as const).flatMap((key) => (filters[key] ? [{ key, label: tf(key), value: tf('yes') }] : [])),
  ]
  const moreActive = chips.some((chip) => chip.key !== 'category')
  // A link that already sets one of these filters opens the panel that holds them.
  const [moreOpen, setMoreOpen] = useState(moreActive)

  return (
    <>
      <div className="row" style={{ gap: 10 }}>
        <label className="search" style={{ cursor: 'text' }}>
          <Search size={18} />
          <input
            type="search"
            value={q}
            maxLength={200}
            placeholder={t('searchPlaceholder')}
            aria-label={tf('search')}
            onChange={(event) => setQ(event.target.value)}
            style={{ flex: 1, border: 0, outline: 0, background: 'none', font: 'inherit', color: 'var(--fg)' }}
          />
        </label>
        <button type="button" className={`fb tall${moreOpen || moreActive ? ' on' : ''}`} aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)}>
          <Sliders size={16} />
          {tf('moreFilters')}
        </button>
        <MenuButton label={<Sort size={18} />} className="fb sq" align="right">
          {(close) => (
            <div style={{ width: 240 }} aria-label={tf('sort')}>
              <div className="mlab">{tf('sort')}</div>
              {PRODUCT_FAMILY_SORTS.map((value) => (
                <button
                  key={value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={filters.sort === value}
                  className={`mi${filters.sort === value ? ' on' : ''}`}
                  style={{ width: '100%', border: 0 }}
                  onClick={() => {
                    close()
                    set('sort', value)
                  }}
                >
                  {tf(`sortOptions.${value}`)}
                </button>
              ))}
            </div>
          )}
        </MenuButton>
      </div>

      {moreOpen ? (
        <div className="soft" style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
          {selects.map(select)}
          {dateInput('validOn')}
          {dateInput('updatedFrom', { max: filters.updatedTo })}
          {dateInput('updatedTo', { min: filters.updatedFrom })}
          {checkbox('latestOnly', tf('latestOnly'))}
          {checkbox('favorites', tf('favorites'))}
          {checkbox('archived', tf('archived'))}
        </div>
      ) : null}

      {categories.length > 0 ? (
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <MenuButton
            label={
              <>
                <Box size={16} />
                {tf('category')}
                <ChevronDown size={14} />
              </>
            }
            className="fb"
          >
            {(close) => (
              <div style={{ width: 240 }}>
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    role="menuitemradio"
                    aria-checked={filters.category === category}
                    className={`mi${filters.category === category ? ' on' : ''}`}
                    style={{ width: '100%', border: 0 }}
                    onClick={() => {
                      close()
                      set('category', filters.category === category ? '' : category)
                    }}
                  >
                    {category}
                  </button>
                ))}
              </div>
            )}
          </MenuButton>
          <span className="vsep" />
          {categories.slice(0, QUICK_CATEGORIES).map((category) => (
            <button key={category} type="button" aria-pressed={filters.category === category} className={`fb${filters.category === category ? ' on' : ''}`} onClick={() => set('category', filters.category === category ? '' : category)}>
              {category}
            </button>
          ))}
        </div>
      ) : null}

      {chips.length > 0 ? (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {chips.map((chip) => (
            <span key={chip.key} className="af">
              <span>{chip.label}</span>
              <span>
                {chip.value}
                <button
                  type="button"
                  aria-label={t('removeFilter', { name: chip.label })}
                  style={{ border: 0, background: 'none', color: 'inherit', padding: 0, display: 'inline-flex', cursor: 'pointer' }}
                  onClick={() => set(chip.key, EMPTY_PRODUCT_FAMILY_FILTERS[chip.key])}
                >
                  <X size={13} />
                </button>
              </span>
            </span>
          ))}
          <button
            type="button"
            className="clear"
            style={{ border: 0, background: 'none', cursor: 'pointer' }}
            onClick={() => {
              setQ('')
              apply({ ...EMPTY_PRODUCT_FAMILY_FILTERS, sort: filters.sort })
            }}
          >
            {t('clearAll')}
          </button>
        </div>
      ) : null}
    </>
  )
}

/** The design's "Product families": own and shared tabs, search and filters, and one row per family version. */
export const V2FamiliesList = ({
  tab,
  counts,
  families,
  total,
  filters,
  categories,
  brands,
  owners,
  today,
  loadFailed,
}: {
  tab: 'own' | 'shared'
  counts: { own: number; shared: number }
  families: ProductFamilySummary[]
  /** Families on the tab before filtering. */
  total: number
  filters: ProductFamilyFilters
  categories: string[]
  brands: string[]
  owners: string[]
  /** `priceValidityToday()` from the server, so the badges match the server render. */
  today: string
  loadFailed: boolean
}) => {
  const t = useTranslations('v2.families')
  const router = useRouter()
  useV2Crumbs([{ label: t('title') }])
  const filtered = families.length < total || filters.q !== ''
  const shared = tab === 'shared'

  return (
    <div className="page">
      <h1 className="h1">{t('title')}</h1>
      <LoadingRegionProvider>
        <div className="tabs" role="tablist">
          {(['own', 'shared'] as const).map((key) => (
            <PendingLink key={key} href={key === 'shared' ? '/v2/product-families?tab=shared' : '/v2/product-families'} role="tab" aria-selected={tab === key} className={`tab${tab === key ? ' on' : ''}`}>
              <span>
                {t(key === 'own' ? 'tabOwn' : 'tabShared')} <span className="ct">{counts[key]}</span>
              </span>
            </PendingLink>
          ))}
          <span className="sp" />
          <ProductFamilyCreateButton
            trigger={(open) => (
              <button type="button" className="btn o" onClick={open}>
                <Plus size={16} />
                {t('newFamily')}
              </button>
            )}
          />
          <ProductFamilyUploadButton
            trigger={(pick, checking) => (
              <button type="button" className="btn p" disabled={checking} onClick={pick}>
                <Upload size={16} />
                {checking ? t('checking') : t('import')}
              </button>
            )}
          />
        </div>

        {loadFailed ? (
          <div className="al er">
            <div className="t">{t('errorLoading')}</div>
          </div>
        ) : null}

        {/* Remount per tab so the search box and "More filters" start from that tab's URL. */}
        <FiltersBar key={tab} filters={filters} tab={tab} categories={categories} brands={brands} owners={owners} />

        <LoadingRegion>
          <div className="lst">
            <div className="lr hd">
              <span style={{ width: 40 }} />
              <span className="sp">{t('colName')}</span>
              {shared ? <span style={{ width: 140 }}>{t('colOwner')}</span> : null}
              <span style={{ width: 120 }}>{t('colCategory')}</span>
              <span style={{ width: 36 }}>{t('colVersion')}</span>
              <span style={{ width: 170 }}>{t('colValidity')}</span>
              {shared ? null : <span style={{ width: 40 }}>{t('colShared')}</span>}
              <span style={{ width: 32 }} />
            </div>
            {families.length === 0 ? (
              <div className="lr s m" style={{ justifyContent: 'center', minHeight: 120 }}>
                {filtered ? t('noMatches') : shared ? t('emptyShared') : t('emptyOwn')}
              </div>
            ) : null}
            {families.map((family) => {
              const meta = [family.technicalName, family.productLineCount === undefined ? null : t('productLines', { count: family.productLineCount })].filter(Boolean).join(' · ')
              return (
                <div
                  key={family.id}
                  className="lr"
                  style={{ cursor: 'pointer' }}
                  // Links and buttons inside the row do their own job; anywhere else opens the family.
                  onClick={(event) => {
                    if (!(event.target as Element).closest('a, button, input, [role="menu"]')) router.push(familyHref(family.id))
                  }}
                >
                  <span className="th">
                    <Box size={18} />
                  </span>
                  <span className="col sp" style={{ minWidth: 0 }}>
                    <span className="row" style={{ gap: 6, minWidth: 0 }}>
                      <Link href={familyHref(family.id)} className="ttl ell">
                        {family.name}
                      </Link>
                      {family.isFavorite ? <Star size={14} style={{ color: 'var(--ac)', fill: 'currentColor', flex: 'none' }} aria-label={t('favoriteBadge')} /> : null}
                      {family.archivedAt ? <span className="bd arc" style={{ height: 20, fontSize: 11 }}>{t('archived')}</span> : null}
                    </span>
                    {meta ? <span className="s m ell">{meta}</span> : null}
                  </span>
                  {shared ? (
                    <span className="s m ell" style={{ width: 140 }}>
                      {family.ownerCompanyName ?? '—'}
                      {family.shareDiscountPct ? ` · −${family.shareDiscountPct}%` : ''}
                    </span>
                  ) : null}
                  <span className="s m ell" style={{ width: 120 }}>
                    {family.category ?? '—'}
                  </span>
                  <span className="s num" style={{ width: 36 }}>
                    v{family.version}
                  </span>
                  <span style={{ width: 170 }}>
                    <ValidityBadge
                      status={family.isPublished ? priceValidityStatus(family, today) : 'unpublished'}
                      priceValidTo={family.priceValidTo}
                      today={today}
                      unpublishedTone="plain"
                    />
                  </span>
                  {shared ? null : (
                    <span style={{ width: 40 }}>
                      {family.shareCount ? (
                        <span className="row s m" style={{ gap: 6 }} title={t('sharedWith', { count: family.shareCount })}>
                          <LinkIcon size={14} />
                          {family.shareCount}
                        </span>
                      ) : (
                        <span className="s m3">—</span>
                      )}
                    </span>
                  )}
                  <span className="row" style={{ width: 32 }}>
                    <RowMenu family={family} own={!shared} />
                  </span>
                </div>
              )
            })}
          </div>
        </LoadingRegion>
      </LoadingRegionProvider>
    </div>
  )
}
