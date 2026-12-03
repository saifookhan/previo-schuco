'use client'

import type { BusinessUnit, BusinessUnitInput, CompanyProfile, CompanyProfileResponse, TextTemplate } from '@schuco/contracts'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { RichTextModule } from '@/components/quote-editor/rich-text-module'
import { useAuth } from '@/hooks/use-auth'
import { emptyUnit, readLogo, templatePreview, unitInput, useCompanySettings } from '@/hooks/use-company-settings'
import { showToast } from '@/lib/toast'

import { initials } from '../format'
import { Building, More, Plus, Text } from '../icons'
import { MenuButton } from '../menu-button'
import { V2Portal } from '../portal'
import { V2Dialog } from '../quote-editor/v2-dialogs'
import { SettingsHeader } from './settings-header'

type ProfileField = keyof CompanyProfile

/** The company types Schüco switches on; shown, not changed here. */
const CAPABILITIES = ['manufacturer', 'supplier', 'client'] as const

/** A section of the page: its title and hint on the left, its content on the right. */
const Section = ({ title, hint, first, children }: { title: string; hint: string; first?: boolean; children: React.ReactNode }) => (
  <section className="sec" style={first ? { borderTop: 0, paddingTop: 8 } : undefined}>
    <div className="col" style={{ gap: 4 }}>
      <h2 className="h3">{title}</h2>
      <span className="s m">{hint}</span>
    </div>
    <div className="col" style={{ gap: 14, minWidth: 0 }}>
      {children}
    </div>
  </section>
)

/** The ⋯ menu of a business unit or a saved text: Edit and Delete. */
const RowMenu = ({ label, onEdit, onDelete }: { label: string; onEdit: () => void; onDelete: () => void }) => {
  const t = useTranslations('v2.settings.company')
  const item = (text: string, action: () => void, close: () => void, danger = false) => (
    <button
      type="button"
      role="menuitem"
      className={`mi${danger ? ' dg' : ''}`}
      style={{ width: '100%', border: 0, background: 'none', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
      onClick={() => {
        close()
        action()
      }}
    >
      {text}
    </button>
  )
  return (
    <MenuButton label={<More size={16} />} className="btn g xs i" align="right" ariaLabel={label}>
      {(close) => (
        <div style={{ width: 180 }}>
          {item(t('edit'), onEdit, close)}
          {item(t('delete'), onDelete, close, true)}
        </div>
      )}
    </MenuButton>
  )
}

/** Asks before something is deleted. */
const ConfirmDelete = ({ title, text, onCancel, onConfirm }: { title: string; text: string; onCancel: () => void; onConfirm: () => Promise<unknown> }) => {
  const t = useTranslations('v2.settings.company')
  const tc = useTranslations('settingsCompany')
  const [busy, setBusy] = useState(false)
  return (
    <V2Portal>
      <V2Dialog
        title={title}
        width={440}
        onClose={() => !busy && onCancel()}
        footer={
          <>
            <button type="button" className="btn o" disabled={busy} onClick={onCancel}>
              {tc('cancel')}
            </button>
            <button
              type="button"
              className="btn d"
              disabled={busy}
              onClick={() => {
                setBusy(true)
                void onConfirm().finally(() => setBusy(false))
              }}
            >
              {t('delete')}
            </button>
          </>
        }
      >
        <p className="s m" style={{ margin: 0 }}>
          {text}
        </p>
      </V2Dialog>
    </V2Portal>
  )
}

/** Adding or changing a business unit: name, address, contacts, colour, logo and the users who work for it. */
const UnitDialog = ({
  unit,
  contacts,
  onClose,
  onSave,
}: {
  unit: BusinessUnit | null
  contacts: CompanyProfileResponse['salesContacts']
  onClose: () => void
  onSave: (input: BusinessUnitInput) => Promise<boolean>
}) => {
  const t = useTranslations('v2.settings.company')
  const tc = useTranslations('settingsCompany')
  const [form, setForm] = useState<BusinessUnitInput>(unit ? unitInput(unit) : emptyUnit())
  const [saving, setSaving] = useState(false)
  const set = (patch: Partial<BusinessUnitInput>) => setForm((current) => ({ ...current, ...patch }))

  const chooseLogo = (file: File | undefined) => {
    if (file && !readLogo(file, (logoDataUrl) => set({ logoDataUrl }))) showToast(tc('logoTooLarge'), 'error')
  }
  const text = (key: 'name' | 'address' | 'email' | 'phone', label: string, span = false) => (
    <div className="fld" style={span ? { gridColumn: '1 / -1' } : undefined}>
      <label htmlFor={`v2-unit-${key}`}>{label}</label>
      <input id={`v2-unit-${key}`} className="inp" required={key === 'name'} value={form[key] ?? ''} onChange={(event) => set({ [key]: event.target.value })} />
    </div>
  )

  return (
    <V2Portal>
      <V2Dialog
        title={unit ? tc('editUnit') : tc('addUnit')}
        width={600}
        onClose={() => !saving && onClose()}
        footer={
          <>
            <button type="button" className="btn o" disabled={saving} onClick={onClose}>
              {tc('cancel')}
            </button>
            <button type="submit" form="v2-unit-form" className="btn p" disabled={saving || !form.name.trim()}>
              {tc('saveUnit')}
            </button>
          </>
        }
      >
        <form
          id="v2-unit-form"
          className="col"
          style={{ gap: 16 }}
          onSubmit={(event) => {
            event.preventDefault()
            setSaving(true)
            void onSave(form).then((saved) => {
              setSaving(false)
              if (saved) onClose()
            })
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {text('name', tc('unitName'), true)}
            {text('address', tc('unitAddress'), true)}
            {text('email', tc('fieldEmail'))}
            {text('phone', tc('fieldPhone'))}
            <div className="fld">
              <label htmlFor="v2-unit-color">{tc('unitColor')}</label>
              <span className="row" style={{ gap: 10 }}>
                <input
                  id="v2-unit-color"
                  type="color"
                  value={form.primaryColor}
                  onChange={(event) => set({ primaryColor: event.target.value.toUpperCase() })}
                  style={{ width: 48, height: 40, border: 0, borderRadius: 10, padding: 0, background: 'none', cursor: 'pointer' }}
                />
                <span className="s m num">{form.primaryColor}</span>
              </span>
            </div>
            <div className="fld">
              <span className="lbl">{tc('unitLogo')}</span>
              <span className="row" style={{ gap: 10, minHeight: 40 }}>
                {form.logoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a data URL picked by the user
                  <img src={form.logoDataUrl} alt="" style={{ height: 32, maxWidth: 110, objectFit: 'contain' }} />
                ) : (
                  <span className="s m">{tc('noLogo')}</span>
                )}
                <label className="btn o sm" style={{ cursor: 'pointer' }}>
                  {tc('uploadLogo')}
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={(event) => chooseLogo(event.target.files?.[0])} />
                </label>
                {form.logoDataUrl ? (
                  <button type="button" className="btn g sm" onClick={() => set({ logoDataUrl: null })}>
                    {tc('removeLogo')}
                  </button>
                ) : null}
              </span>
              <span className="xs m">{tc('logoHint')}</span>
            </div>
          </div>
          <div className="col" style={{ gap: 8 }} role="group" aria-labelledby="v2-unit-users">
            <span id="v2-unit-users" className="lbl">
              {tc('unitUsers')}
            </span>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {contacts.map((contact) => {
                const on = form.userIds.includes(contact.id)
                return (
                  <button
                    key={contact.id}
                    type="button"
                    className={`fb${on ? ' on' : ''}`}
                    aria-pressed={on}
                    style={{ height: 32, cursor: 'pointer' }}
                    onClick={() => set({ userIds: on ? form.userIds.filter((id) => id !== contact.id) : [...form.userIds, contact.id] })}
                  >
                    {contact.name || contact.email}
                  </button>
                )
              })}
            </div>
          </div>
        </form>
      </V2Dialog>
    </V2Portal>
  )
}

/** Adding or changing a saved text: its name and the text itself. */
const TemplateDialog = ({ template, onClose, onSave }: { template: TextTemplate | null; onClose: () => void; onSave: (value: { id: string | null; name: string; html: string }) => Promise<boolean> }) => {
  const t = useTranslations('v2.settings.company')
  const tc = useTranslations('settingsCompany')
  const [name, setName] = useState(template?.name ?? '')
  const [html, setHtml] = useState(template?.html ?? '')
  const [saving, setSaving] = useState(false)
  return (
    <V2Portal>
      <V2Dialog
        title={template ? tc('editTemplate') : t('addTemplate')}
        width={680}
        onClose={() => !saving && onClose()}
        footer={
          <>
            <button type="button" className="btn o" disabled={saving} onClick={onClose}>
              {tc('cancel')}
            </button>
            <button type="submit" form="v2-template-form" className="btn p" disabled={saving || !name.trim()}>
              {tc('save')}
            </button>
          </>
        }
      >
        <form
          id="v2-template-form"
          className="col"
          style={{ gap: 16 }}
          onSubmit={(event) => {
            event.preventDefault()
            setSaving(true)
            void onSave({ id: template?.id ?? null, name, html }).then((saved) => {
              setSaving(false)
              if (saved) onClose()
            })
          }}
        >
          <div className="fld">
            <label htmlFor="v2-template-name">{tc('templateName')}</label>
            <input id="v2-template-name" className="inp" required maxLength={200} value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="v2-rich">
            <RichTextModule html={html} onChange={setHtml} />
          </div>
        </form>
      </V2Dialog>
    </V2Portal>
  )
}

/** The design's Settings → Company: profile, capabilities, business units, sales contacts and saved texts. */
export const V2Company = ({
  initialProfile,
  initialTemplates,
  templatesFailed,
}: {
  initialProfile: CompanyProfileResponse
  initialTemplates: TextTemplate[]
  templatesFailed: boolean
}) => {
  const t = useTranslations('v2.settings.company')
  const tc = useTranslations('settingsCompany')
  const ta = useTranslations('adminCompanies.typeValue')
  const { user } = useAuth()
  const settings = useCompanySettings(initialProfile, initialTemplates)
  const { data, templates } = settings
  // Only what was typed; everything else shows the saved value, so a reloaded profile or a new contact is never overwritten.
  const [profileEdits, setProfileEdits] = useState<Partial<Record<ProfileField, string>>>({})
  const [phoneEdits, setPhoneEdits] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [unitEditing, setUnitEditing] = useState<BusinessUnit | 'new' | null>(null)
  const [templateEditing, setTemplateEditing] = useState<TextTemplate | 'new' | null>(null)
  const [deleting, setDeleting] = useState<{ unit: BusinessUnit } | { template: TextTemplate } | null>(null)

  const profileValue = (key: ProfileField) => profileEdits[key] ?? data.profile[key] ?? ''
  const profileChanged = (Object.keys(profileEdits) as ProfileField[]).some((key) => profileEdits[key] !== (data.profile[key] ?? ''))
  const changedPhones = data.salesContacts.filter((contact) => contact.id in phoneEdits && phoneEdits[contact.id] !== (contact.phone ?? ''))
  const dirty = profileChanged || changedPhones.length > 0

  const discard = () => {
    setProfileEdits({})
    setPhoneEdits({})
  }
  /** Saves the profile and the changed phones together; one "Saved" for all of it. What failed stays typed. */
  const save = async () => {
    setSaving(true)
    const [profileSaved, ...phonesSaved] = await Promise.all([
      profileChanged ? settings.saveProfile({ ...data.profile, ...profileEdits }, true) : true,
      ...changedPhones.map((contact) => settings.savePhone(contact.id, phoneEdits[contact.id] ?? '', true)),
    ])
    setSaving(false)
    if (profileSaved) setProfileEdits({})
    const savedIds = new Set(changedPhones.filter((_, i) => phonesSaved[i]).map((contact) => contact.id))
    setPhoneEdits((current) => Object.fromEntries(Object.entries(current).filter(([id]) => !savedIds.has(id))))
    if (profileSaved && phonesSaved.every(Boolean)) showToast(tc('savedSuccessfully'))
  }

  const field = (key: ProfileField, label: string, readOnly = false) => (
    <div className="fld">
      <label htmlFor={`v2-company-${key}`}>{label}</label>
      <input
        id={`v2-company-${key}`}
        className="inp"
        value={profileValue(key)}
        readOnly={readOnly}
        title={readOnly ? tc('managedBySuperAdmin') : undefined}
        style={readOnly ? { background: 'var(--raise)', color: 'var(--fg2)' } : undefined}
        onChange={(event) => setProfileEdits((current) => ({ ...current, [key]: event.target.value }))}
      />
    </div>
  )

  return (
    <div className="page">
      <SettingsHeader tab="company" />
      <div className="col">
        <Section title={tc('companyDetails')} hint={tc('companyDetailsHint')} first>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            {field('name', tc('fieldName'), true)}
            {field('vatNumber', tc('fieldVatNumber'), true)}
            {field('fiscalCode', tc('fieldFiscalCode'))}
            {field('sdiCode', tc('fieldSdiCode'))}
            <div style={{ gridColumn: '1 / -1' }}>{field('fiscalAddress', tc('fieldFiscalAddress'))}</div>
            {field('phone', tc('fieldPhone'))}
            {field('email', tc('fieldEmail'))}
            {field('pecEmail', tc('fieldPecEmail'))}
          </div>
          <span className="xs m">{tc('managedBySuperAdmin')}</span>
        </Section>

        {user ? (
          <Section title={t('capabilities')} hint={t('capabilitiesHint')}>
            <div className="row" style={{ gap: 24, flexWrap: 'wrap' }}>
              {CAPABILITIES.map((key) => (
                <span key={key} className="row" style={{ gap: 10 }}>
                  <span className={`tg${user.company.capabilities[key] ? ' on' : ''}`} role="switch" aria-checked={user.company.capabilities[key]} aria-disabled="true" aria-label={ta(key)} />
                  {ta(key)}
                </span>
              ))}
            </div>
          </Section>
        ) : null}

        <Section title={tc('businessUnits')} hint={tc('businessUnitsHint')}>
          <div className="lst">
            {data.businessUnits.length === 0 ? <div className="lr s m" style={{ minHeight: 52 }}>{tc('noUnits')}</div> : null}
            {data.businessUnits.map((unit) => (
              <div key={unit.id} className="lr" style={{ minHeight: 52 }}>
                {unit.logoDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a data URL from the company profile
                  <img src={unit.logoDataUrl} alt="" style={{ width: 32, height: 32, objectFit: 'contain' }} />
                ) : (
                  <span className="th" style={{ width: 32, height: 32, color: unit.primaryColor }}>
                    <Building size={16} />
                  </span>
                )}
                <span className="col sp" style={{ minWidth: 0 }}>
                  <span className="ell">{unit.name}</span>
                  <span className="xs m ell">{[unit.address, unit.email, unit.phone].filter(Boolean).join(' · ') || '—'}</span>
                </span>
                <span className="s m">{tc('unitUsersCount', { count: unit.userIds.length })}</span>
                <RowMenu label={tc('editUnit')} onEdit={() => setUnitEditing(unit)} onDelete={() => setDeleting({ unit })} />
              </div>
            ))}
          </div>
          <button type="button" className="btn g sm" style={{ alignSelf: 'flex-start' }} onClick={() => setUnitEditing('new')}>
            <Plus size={15} />
            {tc('addUnit')}
          </button>
        </Section>

        <Section title={tc('salesContacts')} hint={tc('salesContactsHint')}>
          <div className="lst">
            {data.salesContacts.map((contact) => {
              const name = contact.name || contact.email
              return (
                <div key={contact.id} className="lr" style={{ minHeight: 52 }}>
                  <span className="av sm g" aria-hidden>
                    {initials(name)}
                  </span>
                  <span className="col sp" style={{ minWidth: 0 }}>
                    <span className="ell">{name}</span>
                    <span className="xs m ell">{contact.email}</span>
                  </span>
                  <input
                    className="inp"
                    style={{ width: 200, height: 36 }}
                    value={phoneEdits[contact.id] ?? contact.phone ?? ''}
                    placeholder={tc('fieldPhone')}
                    aria-label={tc('phoneOf', { name })}
                    onChange={(event) => setPhoneEdits((current) => ({ ...current, [contact.id]: event.target.value }))}
                  />
                </div>
              )
            })}
          </div>
        </Section>

        <Section title={tc('textTemplates')} hint={tc('textTemplatesHint')}>
          {templatesFailed ? (
            <div className="al er">
              <div className="t">{t('templatesFailed')}</div>
            </div>
          ) : null}
          <div className="lst">
            {templates.length === 0 && !templatesFailed ? <div className="lr s m" style={{ minHeight: 52 }}>{tc('noTemplates')}</div> : null}
            {templates.map((template) => (
              <div key={template.id} className="lr" style={{ minHeight: 52 }}>
                <span className="th" style={{ width: 32, height: 32 }}>
                  <Text size={16} />
                </span>
                <span className="col sp" style={{ minWidth: 0 }}>
                  <span className="ell">{template.name}</span>
                  <span className="xs m ell" style={{ maxWidth: 420 }}>
                    {templatePreview(template) || '—'}
                  </span>
                </span>
                <RowMenu label={tc('editTemplate')} onEdit={() => setTemplateEditing(template)} onDelete={() => setDeleting({ template })} />
              </div>
            ))}
          </div>
          <button type="button" className="btn g sm" style={{ alignSelf: 'flex-start' }} onClick={() => setTemplateEditing('new')}>
            <Plus size={15} />
            {t('addTemplate')}
          </button>
        </Section>

        <div className="row" style={{ justifyContent: 'flex-end', gap: 8, paddingTop: 8 }}>
          <button type="button" className="btn g" disabled={!dirty || saving} onClick={discard}>
            {t('discard')}
          </button>
          <button type="button" className="btn p" disabled={!dirty || saving} onClick={() => void save()}>
            {tc('saveChanges')}
          </button>
        </div>
      </div>

      {unitEditing ? (
        <UnitDialog
          unit={unitEditing === 'new' ? null : unitEditing}
          contacts={data.salesContacts}
          onClose={() => setUnitEditing(null)}
          onSave={(input) => settings.saveUnit(unitEditing === 'new' ? null : unitEditing.id, input)}
        />
      ) : null}
      {templateEditing ? (
        <TemplateDialog template={templateEditing === 'new' ? null : templateEditing} onClose={() => setTemplateEditing(null)} onSave={settings.saveTemplate} />
      ) : null}
      {deleting ? (
        <ConfirmDelete
          title={'unit' in deleting ? tc('deleteUnit') : tc('deleteTemplate')}
          text={'unit' in deleting ? tc('deleteUnitConfirm', { name: deleting.unit.name }) : tc('deleteTemplateConfirm', { name: deleting.template.name })}
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            const removed = 'unit' in deleting ? await settings.removeUnit(deleting.unit) : await settings.removeTemplate(deleting.template)
            if (removed) setDeleting(null)
          }}
        />
      ) : null}
    </div>
  )
}
