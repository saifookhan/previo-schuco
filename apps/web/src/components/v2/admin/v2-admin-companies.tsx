'use client'

import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'

import { LoadingRegion, LoadingRegionProvider } from '@/components/ui/loading-region'
import { useCompanyActive, useCompanyForm } from '@/hooks/use-company-admin'
import { activeCapabilityKeys, CAPABILITY_KEYS } from '@/lib/company-capabilities'
import type { CompaniesListResponse, CompanyDto } from '@schuco/contracts'

import { initials } from '../format'
import { More, Plus } from '../icons'
import { SearchInput } from '../search-input'
import { MenuButton } from '../menu-button'
import { V2Portal } from '../portal'
import { V2Dialog } from '../quote-editor/v2-dialogs'
import { filterLabel, RadioMenu } from '../radio-menu'
import { ToggleRow } from '../toggle-row'
import { useV2Crumbs } from '../v2-shell'

type Capability = (typeof CAPABILITY_KEYS)[number]
type Company = CompaniesListResponse['companies'][number]

/** The design's badge tone of each capability. */
const CAPABILITY_TONE: Record<Capability, string> = { platform: '', manufacturer: 'inf', supplier: 'ac', client: '' }

/** New company or Edit company: the capabilities (at least one), the name and the VAT number. */
const CompanyDialog = ({ company, model }: { company: CompanyDto | null; model: ReturnType<typeof useCompanyForm> }) => {
  const t = useTranslations('adminCompanies')
  const { form, saving, error, close, update, save } = model
  if (!form) return null
  const id = company?.id ?? 'new'
  return (
    <V2Portal>
      <V2Dialog
        title={company ? t('editCompanyTitle') : t('newCompanyTitle')}
        width={480}
        onClose={close}
        footer={
          <>
            <button type="button" className="btn o" disabled={saving} onClick={close}>
              {t('cancel')}
            </button>
            <button type="submit" form={`v2-company-${id}`} className="btn p" disabled={saving}>
              {company ? (saving ? t('saving') : t('save')) : saving ? t('creating') : t('create')}
            </button>
          </>
        }
      >
        <form
          id={`v2-company-${id}`}
          className="col"
          style={{ gap: 16 }}
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <div className="fld">
            <label htmlFor={`v2-company-${id}-name`}>{t('fieldName')}</label>
            <input id={`v2-company-${id}-name`} className="inp" required value={form.name} onChange={(event) => update({ name: event.target.value })} />
          </div>
          <div className="fld">
            <label htmlFor={`v2-company-${id}-vat`}>{t('fieldVatNumber')}</label>
            <input id={`v2-company-${id}-vat`} className="inp" required value={form.vatNumber} onChange={(event) => update({ vatNumber: event.target.value })} />
          </div>
          <div className="col" style={{ gap: 12 }} role="group" aria-label={t('fieldType')}>
            <span className="lbl">{t('fieldType')}</span>
            {CAPABILITY_KEYS.map((key) => (
              <ToggleRow
                key={key}
                on={form.capabilities[key]}
                label={t(`typeValue.${key}`)}
                hint={t(`typeHint.${key}`)}
                onChange={(on) => update({ capabilities: { ...form.capabilities, [key]: on } })}
              />
            ))}
          </div>
          {error ? <span className="s" style={{ color: 'var(--er)' }}>{error}</span> : null}
        </form>
      </V2Dialog>
    </V2Portal>
  )
}

/** One company: its capabilities, users who can sign in, the Active switch and Edit in the ⋯ menu. */
const CompanyRow = ({ company, onEdit }: { company: Company; onEdit: () => void }) => {
  const t = useTranslations('adminCompanies')
  const tv = useTranslations('v2.admin.companies')
  const { toggling, toggle } = useCompanyActive(company)
  // Deactivating locks every user of the company out, so it asks first; activating doesn't.
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="lr">
      <span className="av g" style={{ width: 40, height: 40, borderRadius: 10 }} aria-hidden>
        {initials(company.name)}
      </span>
      <span className="col sp" style={{ minWidth: 0 }}>
        <span className="ttl ell">{company.name}</span>
        <span className="s m ell">{tv('vat', { vat: company.vatNumber })}</span>
      </span>
      <span className="row" style={{ gap: 6, width: 260, flexWrap: 'wrap' }}>
        {activeCapabilityKeys(company.capabilities).map((key) => (
          <span key={key} className={`bd ${CAPABILITY_TONE[key]}`}>
            {t(`typeValue.${key}`)}
          </span>
        ))}
      </span>
      <span className="s m" style={{ width: 90 }}>
        {tv('users', { count: company.activeUserCount })}
      </span>
      <span className="row" style={{ gap: 8, width: 130 }}>
        <button
          type="button"
          className={`tg${company.isActive ? ' on' : ''}`}
          role="switch"
          aria-checked={company.isActive}
          aria-label={`${company.name}: ${company.isActive ? t('deactivate') : t('activate')}`}
          title={company.isActive ? t('deactivate') : t('activate')}
          disabled={toggling}
          style={{ cursor: toggling ? 'wait' : 'pointer' }}
          onClick={() => (company.isActive ? setConfirming(true) : void toggle())}
        />
        <span className="s">{company.isActive ? t('active') : t('inactive')}</span>
      </span>
      <MenuButton label={<More size={16} />} className="btn g xs i" align="right" ariaLabel={`${t('edit')}: ${company.name}`}>
        {(close) => (
          <button
            type="button"
            role="menuitem"
            className="mi"
            style={{ width: 200, border: 0, background: 'none', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
            onClick={() => {
              close()
              onEdit()
            }}
          >
            {t('edit')}
          </button>
        )}
      </MenuButton>
      {confirming ? (
        <V2Portal>
          <V2Dialog
            title={t('deactivateTitle', { name: company.name })}
            width={440}
            onClose={() => setConfirming(false)}
            footer={
              <>
                <button type="button" className="btn o" onClick={() => setConfirming(false)}>
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  className="btn d"
                  onClick={() => {
                    setConfirming(false)
                    void toggle()
                  }}
                >
                  {tv('deactivate')}
                </button>
              </>
            }
          >
            <p className="s m" style={{ margin: 0 }}>
              {t('deactivate')}
            </p>
          </V2Dialog>
        </V2Portal>
      ) : null}
    </div>
  )
}

const Page = ({ companies, loadFailed }: { companies: Company[]; loadFailed: boolean }) => {
  const t = useTranslations('adminCompanies')
  const tv = useTranslations('v2.admin.companies')
  const ts = useTranslations('v2.shell')
  useV2Crumbs([{ label: ts('admin'), href: '/v2/admin/dashboard' }, { label: ts('nav.adminCompanies') }])
  // One dialog for New and Edit: `editing` picks which company it changes (null: a new one).
  const [editing, setEditing] = useState<CompanyDto | null>(null)
  const form = useCompanyForm(editing)
  const [query, setQuery] = useState('')
  const [capability, setCapability] = useState<Capability | null>(null)

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return companies
      .filter((company) => !capability || company.capabilities[capability])
      .filter((company) => !needle || company.name.toLowerCase().includes(needle) || company.vatNumber.toLowerCase().includes(needle))
  }, [companies, query, capability])

  return (
    <div className="page">
      <div className="row" style={{ alignItems: 'flex-end' }}>
        <div className="col sp">
          <h1 className="h1">{t('title')}</h1>
        </div>
      </div>
      <div className="tabs" role="tablist">
        <span className="tab on" role="tab" aria-selected>
          <span>
            {tv('all')} <span className="ct">{companies.length}</span>
          </span>
        </span>
        <span className="sp" />
        <button
          type="button"
          className="btn p"
          onClick={() => {
            setEditing(null)
            form.open(null)
          }}
        >
          <Plus size={15} />
          {t('newCompany')}
        </button>
      </div>
      <CompanyDialog company={editing} model={form} />
      {loadFailed ? (
        <div className="al er">
          <div className="t">{t('errorLoading')}</div>
        </div>
      ) : (
        <>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <SearchInput value={query} onChange={setQuery} placeholder={tv('search')} />
            <RadioMenu<Capability | null>
              className={`fb tall${capability ? ' on' : ''}`}
              label={filterLabel(capability ? t(`typeValue.${capability}`) : t('fieldType'))}
              options={[{ value: null, name: tv('allCapabilities') }, ...CAPABILITY_KEYS.map((key) => ({ value: key, name: t(`typeValue.${key}`) }))]}
              value={capability}
              onChange={setCapability}
            />
          </div>
          <LoadingRegion>
            <div className="lst">
              <div className="lr hd">
                <span style={{ width: 40 }} />
                <span className="sp">{tv('company')}</span>
                <span style={{ width: 260 }}>{t('type')}</span>
                <span style={{ width: 90 }}>{tv('activeUsersHeader')}</span>
                <span style={{ width: 130 }}>{t('status')}</span>
                <span style={{ width: 28 }} />
              </div>
              {shown.length === 0 ? <div className="lr s m">{t('noCompaniesFound')}</div> : null}
              {shown.map((company) => (
                <CompanyRow
                  key={company.id}
                  company={company}
                  onEdit={() => {
                    setEditing(company)
                    form.open(company)
                  }}
                />
              ))}
            </div>
          </LoadingRegion>
        </>
      )}
    </div>
  )
}

/** The design's Admin → Companies (super-admin): every company, New company, Edit and the Active switch. */
export const V2AdminCompanies = (props: Parameters<typeof Page>[0]) => (
  <LoadingRegionProvider>
    <Page {...props} />
  </LoadingRegionProvider>
)
