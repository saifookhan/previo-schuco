'use client'

import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'

import { ProductFamilyUploadButton } from '@/components/product-family-upload-button'
import { LoadingRegion, LoadingRegionProvider, useLoadingTransition } from '@/components/ui/loading-region'
import { PendingLink } from '@/components/ui/pending-link'
import { useAuth } from '@/hooks/use-auth'
import { useFamilyCopy } from '@/hooks/use-family-copy'
import { Link, useRouter } from '@/i18n/navigation'
import { familyImageSrc } from '@/components/quote-print/use-quote-print'
import { lastValidToOf, productFamilyHistoryNames } from '@/lib/product-family-detail'
import { showToast } from '@/lib/toast'
import type { ProductFamilyDetail, ProductFamilyImage } from '@/types/product-family'
import type { FamilyVersionsResponse } from '@schuco/contracts'

import { Image as ImageIcon, More, Upload } from '../icons'
import { MenuButton } from '../menu-button'
import { V2Dialog } from '../quote-editor/v2-dialogs'
import { useV2Crumbs } from '../v2-shell'
import { CopyDialog } from './copy-dialog'
import { FamilySide, useValidityRange } from './family-side'
import { HistoryTab } from './history-tab'
import { PriceTables } from './price-tables'
import { V2ShareButton } from './share-dialog'
import { usePriceText } from './use-price-text'
import { VersionsTab } from './versions-tab'

export type V2FamilyTab = 'overview' | 'prices' | 'versions' | 'history'

/** Pictures shown next to each other above the product lines; the rest are counted. */
const SHOWN_IMAGES = 4

/** The current family page, for what the design's page doesn't do yet (editing lines and options, pictures, copying). */
const classicHref = (id: string) => `/app/product-families/${id}`

const Overview = ({ detail, images, price }: { detail: ProductFamilyDetail; images: ProductFamilyImage[]; price: ReturnType<typeof usePriceText> }) => {
  const t = useTranslations('v2.family')
  const { family, lines, characteristics, relations } = detail
  const mains = characteristics.filter((item) => !item.parentId)
  const linesUsing = new Map<string, number>()
  for (const relation of relations) linesUsing.set(relation.characteristicId, (linesUsing.get(relation.characteristicId) ?? 0) + 1)

  const description = [family.description1, family.description2].filter((text): text is string => Boolean(text))
  return (
    <div className="col" style={{ gap: 24, minWidth: 0 }}>
      {description.length > 0 || family.note ? (
        <div className="col s m" style={{ gap: 6, maxWidth: 720 }}>
          {description.map((text, index) => (
            <p key={index} style={{ margin: 0, whiteSpace: 'pre-line' }}>
              {text}
            </p>
          ))}
          {family.note ? (
            <p style={{ margin: 0, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>
              <span style={{ color: 'var(--fg)' }}>{t('field.note')}: </span>
              {family.note}
            </p>
          ) : null}
        </div>
      ) : null}
      {images.length > 0 ? (
        <div className="row" style={{ gap: 10 }}>
          {images.slice(0, SHOWN_IMAGES).map((image) => (
            <span key={image.id} className="th" style={{ width: 112, height: 84, borderRadius: 12, overflow: 'hidden' }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- served by the API with the session cookie */}
              <img src={familyImageSrc(image)} alt={image.title ?? ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </span>
          ))}
          {images.length > SHOWN_IMAGES ? <span className="s m">+{images.length - SHOWN_IMAGES}</span> : null}
        </div>
      ) : null}

      <div className="col">
        <h2 className="h2" style={{ marginBottom: 6 }}>
          {t('productLines')}
        </h2>
        <div className="lst">
          {lines.length === 0 ? (
            <div className="lr s m" style={{ minHeight: 56 }}>
              {t('noLines')}
            </div>
          ) : null}
          {lines.map((line) => {
            const { kind, amount } = price.line(line)
            return (
              <div key={line.id} className="lr" style={{ minHeight: 56 }}>
                <span className="col sp" style={{ minWidth: 0 }}>
                  <span className="ell">{line.name}</span>
                  {line.description ? <span className="s m ell">{line.description}</span> : null}
                </span>
                <span className="s m ell" style={{ width: 150 }}>
                  {kind}
                </span>
                <span className="num ell" style={{ width: 150, textAlign: 'right' }} title={amount}>
                  {amount}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      <div className="col">
        <div className="row" style={{ marginBottom: 4 }}>
          <h2 className="h2 sp">{t('characteristics')}</h2>
          {family.sourceExcelPath ? <span className="s m">{t('fromSheets')}</span> : null}
        </div>
        {mains.length === 0 ? (
          <div className="s m" style={{ padding: '16px 0', borderTop: '1px solid var(--l1)' }}>
            {t('noCharacteristics')}
          </div>
        ) : null}
        {mains.map((main) => (
          <div key={main.id} className="col" style={{ gap: 10, padding: '16px 0', borderTop: '1px solid var(--l1)' }}>
            <div className="row">
              <span className="sp">{main.name}</span>
              <span className="xs m">{t('appliesTo', { count: linesUsing.get(main.id) ?? 0 })}</span>
            </div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {characteristics
                .filter((option) => option.parentId === main.id)
                .map((option) => (
                  <span
                    key={option.id}
                    className="chr"
                    style={{ height: 'auto', minHeight: 36, flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: 0, padding: '6px 12px', fontWeight: 300 }}
                  >
                    <span className="s">{option.name}</span>
                    <span className="xs m num">{price.option(option)}</span>
                  </span>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** The ⋯ menu: publish, the current page for what this one can't edit yet, and delete. */
const FamilyMenu = ({ detail }: { detail: ProductFamilyDetail }) => {
  const t = useTranslations('v2.family')
  const { can } = useAuth()
  const router = useRouter()
  // Reloads run in the page's loading region, so it shows it is reloading (ADR 0014).
  const { startTransition } = useLoadingTransition()
  const { family, canManage } = detail
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const canEdit = canManage && can('catalog.edit')
  const copy = useFamilyCopy({
    familyId: family.id,
    familyName: family.name,
    validity: family,
    readyForInvoicing: family.readyForInvoicing,
    hrefOf: (id) => `/v2/product-families/${id}`,
  })

  const publish = async () => {
    setBusy(true)
    try {
      const response = await fetch(`/api/product-families/${family.id}/publish`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: !family.isPublished }),
      })
      if (!response.ok) showToast(t('publishFailed'), 'error')
      else startTransition(() => router.refresh())
    } catch {
      showToast(t('publishFailed'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      const response = await fetch(`/api/product-families/${family.id}`, { method: 'DELETE' })
      if (!response.ok) {
        showToast(t('deleteFailed'), 'error')
        return
      }
      showToast(t('deleted', { name: family.name }))
      // Also drops the list's cached render, which still has this family.
      startTransition(() => {
        router.push('/v2/product-families')
        router.refresh()
      })
    } catch {
      showToast(t('deleteFailed'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const item = (label: string, action: () => void, danger = false) => (
    <button type="button" role="menuitem" className={`mi${danger ? ' dg' : ''}`} disabled={busy} style={{ width: '100%', border: 0, background: 'none' }} onClick={action}>
      {label}
    </button>
  )

  return (
    <>
      <MenuButton label={<More size={17} />} className="btn g i" align="right" ariaLabel={t('more')}>
        {(close) => (
          <div style={{ width: 240 }}>
            {canEdit
              ? item(family.isPublished ? t('unpublish') : t('publish'), () => {
                  close()
                  void publish()
                })
              : null}
            {/* Only its own families: the copy is filed under the same owner, which a shared family's isn't. */}
            {canEdit
              ? item(t('copy.menu'), () => {
                  close()
                  copy.start(family.technicalName ?? '')
                })
              : null}
            <Link href={classicHref(family.id)} role="menuitem" className="mi" onClick={close}>
              {canEdit && detail.editable ? t('editClassic') : t('openClassic')}
            </Link>
            {canEdit ? (
              <>
                <div className="msep" />
                {item(
                  t('delete'),
                  () => {
                    close()
                    setDeleting(true)
                  },
                  true,
                )}
              </>
            ) : null}
          </div>
        )}
      </MenuButton>
      {deleting ? (
        <V2Dialog
          title={t('deleteTitle')}
          width={440}
          onClose={() => !busy && setDeleting(false)}
          footer={
            <>
              <button type="button" className="btn o" disabled={busy} onClick={() => setDeleting(false)}>
                {t('cancel')}
              </button>
              <button type="button" className="btn d" disabled={busy} onClick={() => void remove()}>
                {t('delete')}
              </button>
            </>
          }
        >
          <p className="s m">{t('deleteDescription', { name: family.name })}</p>
        </V2Dialog>
      ) : null}
      <CopyDialog detail={detail} copy={copy} />
    </>
  )
}

/** The design's product family page: header with Share and New version, then Overview, Price tables, Versions and History. */
export const V2FamilyDetail = ({
  detail,
  versions,
  tab,
  compare,
  today,
  renderedAt,
}: {
  detail: ProductFamilyDetail
  versions: FamilyVersionsResponse | null
  tab: V2FamilyTab
  compare?: string
  /** `priceValidityToday()` from the server, so the badges match the server render. */
  today: string
  /** When the server rendered the page: an open History reloads on every refresh, as not every change touches updatedAt. */
  renderedAt: string
}) => {
  const t = useTranslations('v2.family')
  const tl = useTranslations('v2.families')
  const range = useValidityRange()
  const { family, canManage, canViewHistory } = detail
  useV2Crumbs([{ label: tl('title'), href: '/v2/product-families' }, { label: family.name }])
  const images = useMemo(() => detail.images.filter((image) => image.localPath).sort((a, b) => a.sortOrder - b.sortOrder), [detail.images])
  const historyNames = useMemo(() => productFamilyHistoryNames(detail), [detail])
  const price = usePriceText(detail)
  const { can } = useAuth()
  const validity = range(family)
  const meta = [family.technicalName, family.category, family.brand, `v${family.version}`, validity ? t('pricesValid', { range: validity }) : null]
    .filter(Boolean)
    .join(' · ')
  // Only once there is something to compare (another version, a copy, or an original).
  const hasVersions = versions !== null && (versions.versions.length > 1 || versions.branches.length > 0 || Boolean(versions.origin))
  const tabs: { key: V2FamilyTab; label: string; count?: number }[] = [
    { key: 'overview', label: t('tabOverview') },
    ...(price.tables.length > 0 ? [{ key: 'prices' as const, label: t('tabPrices'), count: price.tables.length }] : []),
    ...(hasVersions ? [{ key: 'versions' as const, label: t('tabVersions'), count: versions.versions.length }] : []),
    ...(canViewHistory ? [{ key: 'history' as const, label: t('tabHistory') }] : []),
  ]
  const shown = tabs.some((item) => item.key === tab) ? tab : 'overview'
  const href = (key: V2FamilyTab) => `/v2/product-families/${family.id}${key === 'overview' ? '' : `?tab=${key}`}`

  return (
    <LoadingRegionProvider>
      <div className="page">
        <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
          <span className="th" style={{ width: 64, height: 64, borderRadius: 14, overflow: 'hidden' }}>
            {images[0] ? (
              // eslint-disable-next-line @next/next/no-img-element -- served by the API with the session cookie
              <img src={familyImageSrc(images[0])} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <ImageIcon size={26} />
            )}
          </span>
          <div className="col sp" style={{ minWidth: 0 }}>
            <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
              <h1 className="h1" style={{ fontSize: 30 }}>
                {family.name}
              </h1>
              <span className={`bd ${family.isPublished ? 'ok' : ''}`}>
                <i />
                {family.isPublished ? t('published') : t('draft')}
              </span>
              {!detail.editable ? <span className="bd wa">{t('locked')}</span> : null}
              {family.archivedAt ? <span className="bd arc">{tl('archived')}</span> : null}
            </div>
            <span className="s m" style={{ marginTop: 4 }}>
              {meta}
            </span>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <V2ShareButton familyId={family.id} familyName={family.name} isPublished={family.isPublished} />
            {canManage ? (
              <ProductFamilyUploadButton
                version={{
                  familyId: family.id,
                  familyName: family.name,
                  readyForInvoicing: family.readyForInvoicing,
                  lastValidTo: lastValidToOf(versions?.versions ?? [family]),
                }}
                trigger={(pick, checking) => (
                  <button type="button" className="btn o" disabled={checking} onClick={pick}>
                    <Upload size={16} />
                    {checking ? tl('checking') : t('newVersion')}
                  </button>
                )}
              />
            ) : null}
            <FamilyMenu detail={detail} />
          </div>
        </div>

        <div className="tabs" role="tablist">
          {tabs.map((item) => (
            <PendingLink key={item.key} href={href(item.key)} role="tab" aria-selected={shown === item.key} className={`tab${shown === item.key ? ' on' : ''}`}>
              <span>
                {item.label}
                {item.count !== undefined ? <span className="ct"> {item.count}</span> : null}
              </span>
            </PendingLink>
          ))}
        </div>
        <LoadingRegion>
          {shown === 'overview' ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 280px', gap: 32 }}>
              <Overview detail={detail} images={images} price={price} />
              <FamilySide detail={detail} today={today} />
            </div>
          ) : null}
          {shown === 'prices' ? <PriceTables familyId={family.id} tables={price.tables} canEdit={detail.editable && canManage && can('catalog.edit')} /> : null}
          {/* Keyed so moving to another version starts a fresh comparison. */}
          {shown === 'versions' && versions ? <VersionsTab key={family.id} familyId={family.id} graph={versions} initialCompareId={compare} today={today} /> : null}
          {shown === 'history' ? <HistoryTab key={family.id} familyId={family.id} itemNames={historyNames} refreshKey={renderedAt} /> : null}
        </LoadingRegion>
      </div>
    </LoadingRegionProvider>
  )
}
