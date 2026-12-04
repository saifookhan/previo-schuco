'use client'

import type { ActivityTemplate, TextKind, TextTemplate } from '@schuco/contracts'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { RichTextModule } from '@/components/quote-editor/rich-text-module'
import { send } from '@/hooks/use-company-settings'
import { showToast } from '@/lib/toast'

import { Check, Plus, Text } from '../icons'
import { V2Portal } from '../portal'
import { V2Dialog } from '../quote-editor/v2-dialogs'
import { SettingsHeader } from './settings-header'
import { ConfirmDelete, RowMenu, Section } from './v2-company'

/** A saved text's words without its markup, for a one-line preview. */
const preview = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

const byName = (a: TextTemplate, b: TextTemplate) => a.name.localeCompare(b.name)

/** Adding or changing a saved text: its name, the text itself and whether new quotes start with it. */
const TextDialog = ({
  kind,
  template,
  onClose,
  onSave,
}: {
  kind: TextKind
  template: TextTemplate | null
  onClose: () => void
  onSave: (value: { id: string | null; kind: TextKind; name: string; html: string; isDefault: boolean }) => Promise<boolean>
}) => {
  const t = useTranslations('v2.settings.texts')
  const tc = useTranslations('settingsCompany')
  const [name, setName] = useState(template?.name ?? '')
  const [html, setHtml] = useState(template?.html ?? '')
  const [isDefault, setIsDefault] = useState(template?.isDefault ?? false)
  const [saving, setSaving] = useState(false)
  return (
    <V2Portal>
      <V2Dialog
        title={template ? tc('editTemplate') : t('add')}
        width={680}
        onClose={() => !saving && onClose()}
        footer={
          <>
            <button type="button" className="btn o" disabled={saving} onClick={onClose}>
              {tc('cancel')}
            </button>
            <button type="submit" form="v2-text-form" className="btn p" disabled={saving || !name.trim()}>
              {tc('save')}
            </button>
          </>
        }
      >
        <form
          id="v2-text-form"
          className="col"
          style={{ gap: 16 }}
          onSubmit={(event) => {
            event.preventDefault()
            setSaving(true)
            void onSave({ id: template?.id ?? null, kind, name, html, isDefault }).then((saved) => {
              setSaving(false)
              if (saved) onClose()
            })
          }}
        >
          <div className="fld">
            <label htmlFor="v2-text-name">{tc('templateName')}</label>
            <input id="v2-text-name" className="inp" required maxLength={200} value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="v2-rich">
            <RichTextModule html={html} onChange={setHtml} />
          </div>
          <label className="row s" style={{ gap: 8 }}>
            <input type="checkbox" checked={isDefault} onChange={(event) => setIsDefault(event.target.checked)} />
            {t('setDefault')}
          </label>
        </form>
      </V2Dialog>
    </V2Portal>
  )
}

/** Adding or changing an activity: its words and whether it is included. */
const ActivityDialog = ({
  activity,
  onClose,
  onSave,
}: {
  activity: ActivityTemplate | null
  onClose: () => void
  onSave: (value: { id: string | null; description: string; included: boolean }) => Promise<boolean>
}) => {
  const t = useTranslations('v2.settings.texts')
  const tc = useTranslations('settingsCompany')
  const [description, setDescription] = useState(activity?.description ?? '')
  const [included, setIncluded] = useState(activity?.included ?? true)
  const [saving, setSaving] = useState(false)
  return (
    <V2Portal>
      <V2Dialog
        title={activity ? t('editAct') : t('addActT')}
        width={480}
        onClose={() => !saving && onClose()}
        footer={
          <>
            <button type="button" className="btn o" disabled={saving} onClick={onClose}>
              {tc('cancel')}
            </button>
            <button type="submit" form="v2-activity-form" className="btn p" disabled={saving || !description.trim()}>
              {tc('save')}
            </button>
          </>
        }
      >
        <form
          id="v2-activity-form"
          className="col"
          style={{ gap: 16 }}
          onSubmit={(event) => {
            event.preventDefault()
            setSaving(true)
            void onSave({ id: activity?.id ?? null, description, included }).then((saved) => {
              setSaving(false)
              if (saved) onClose()
            })
          }}
        >
          <div className="fld">
            <label htmlFor="v2-activity-description">{t('desc')}</label>
            <input id="v2-activity-description" className="inp" required maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} />
          </div>
          <label className="row s" style={{ gap: 8 }}>
            <input type="checkbox" checked={included} onChange={(event) => setIncluded(event.target.checked)} />
            {t('included')}
          </label>
        </form>
      </V2Dialog>
    </V2Portal>
  )
}

/** Settings → Texts: the opening and closing texts and the activities new quotes start with. */
export const V2Texts = ({ initialTexts, initialActivities }: { initialTexts: TextTemplate[]; initialActivities: ActivityTemplate[] }) => {
  const t = useTranslations('v2.settings.texts')
  const tc = useTranslations('settingsCompany')
  const [texts, setTexts] = useState(initialTexts)
  const [activities, setActivities] = useState(initialActivities)
  const [textEditing, setTextEditing] = useState<{ kind: TextKind; template: TextTemplate | null } | null>(null)
  const [activityEditing, setActivityEditing] = useState<ActivityTemplate | 'new' | null>(null)
  const [deleting, setDeleting] = useState<{ text: TextTemplate } | { activity: ActivityTemplate } | null>(null)

  const fail = (error: string) => showToast(tc('saveFailed', { error }), 'error')

  const saveText = async ({ id, kind, name, html, isDefault }: { id: string | null; kind: TextKind; name: string; html: string; isDefault: boolean }) => {
    const body = { name: name.trim(), html, kind, isDefault }
    const result = id ? await send<TextTemplate>(`/api/company/text-templates/${id}`, 'PUT', body) : await send<TextTemplate>('/api/company/text-templates', 'POST', body)
    if (!result.ok) {
      fail(result.error)
      return false
    }
    const saved = result.data
    // One default per kind: the others lose it when this one takes it.
    setTexts((current) =>
      [...current.filter((item) => item.id !== saved.id).map((item) => (saved.isDefault && item.kind === saved.kind ? { ...item, isDefault: false } : item)), saved].sort(byName),
    )
    showToast(tc('savedSuccessfully'))
    return true
  }

  const saveActivity = async ({ id, description, included }: { id: string | null; description: string; included: boolean }) => {
    const body = { description: description.trim(), included }
    const result = id ? await send<ActivityTemplate>(`/api/company/activity-templates/${id}`, 'PUT', body) : await send<ActivityTemplate>('/api/company/activity-templates', 'POST', body)
    if (!result.ok) {
      fail(result.error)
      return false
    }
    const saved = result.data
    setActivities((current) => (id ? current.map((item) => (item.id === saved.id ? saved : item)) : [...current, saved]))
    showToast(tc('savedSuccessfully'))
    return true
  }

  const textsSection = (kind: TextKind, title: string, hint: string, first = false) => {
    const list = texts.filter((item) => item.kind === kind)
    return (
      <Section title={title} hint={hint} first={first}>
        <div className="lst">
          {list.length === 0 ? (
            <div className="lr s m" style={{ minHeight: 52 }}>
              {t('none')}
            </div>
          ) : null}
          {list.map((template) => (
            <div key={template.id} className="lr" style={{ minHeight: 52 }}>
              <span className="th" style={{ width: 32, height: 32 }}>
                <Text size={16} />
              </span>
              <span className="col sp" style={{ minWidth: 0 }}>
                <span className="row" style={{ gap: 8 }}>
                  <span className="ell">{template.name}</span>
                  {template.isDefault ? (
                    <span className="bd" style={{ height: 20, fontSize: 11 }}>
                      <Check size={11} />
                      {t('default')}
                    </span>
                  ) : null}
                </span>
                <span className="xs m ell" style={{ maxWidth: 420 }}>
                  {preview(template.html) || '—'}
                </span>
              </span>
              <RowMenu label={tc('editTemplate')} onEdit={() => setTextEditing({ kind, template })} onDelete={() => setDeleting({ text: template })} />
            </div>
          ))}
        </div>
        <button type="button" className="btn g sm" style={{ alignSelf: 'flex-start' }} onClick={() => setTextEditing({ kind, template: null })}>
          <Plus size={15} />
          {t('add')}
        </button>
      </Section>
    )
  }

  return (
    <div className="page">
      <SettingsHeader tab="texts" />
      <div className="al inf">
        <div className="t">{t('hint')}</div>
      </div>
      <div className="col" style={{ gap: 0 }}>
        {textsSection('opening', t('opening'), t('openingHint'), true)}
        {textsSection('closing', t('closing'), t('closingHint'))}
        <Section title={t('acts')} hint={t('actsHint')}>
          <div className="lst">
            {activities.length === 0 ? (
              <div className="lr s m" style={{ minHeight: 52 }}>
                {t('noneAct')}
              </div>
            ) : null}
            {activities.map((activity) => (
              <div key={activity.id} className="lr" style={{ minHeight: 48 }}>
                <span className="col sp" style={{ minWidth: 0 }}>
                  <span className="ell">{activity.description}</span>
                </span>
                <span className={`bd ${activity.included ? 'ok' : 'wa'}`}>
                  <i />
                  {activity.included ? t('included') : t('notIncluded')}
                </span>
                <RowMenu label={t('editAct')} onEdit={() => setActivityEditing(activity)} onDelete={() => setDeleting({ activity })} />
              </div>
            ))}
          </div>
          <button type="button" className="btn g sm" style={{ alignSelf: 'flex-start' }} onClick={() => setActivityEditing('new')}>
            <Plus size={15} />
            {t('addAct')}
          </button>
        </Section>
      </div>

      {textEditing ? <TextDialog kind={textEditing.kind} template={textEditing.template} onClose={() => setTextEditing(null)} onSave={saveText} /> : null}
      {activityEditing ? <ActivityDialog activity={activityEditing === 'new' ? null : activityEditing} onClose={() => setActivityEditing(null)} onSave={saveActivity} /> : null}
      {deleting ? (
        <ConfirmDelete
          title={'text' in deleting ? tc('deleteTemplate') : t('deleteAct')}
          text={'text' in deleting ? tc('deleteTemplateConfirm', { name: deleting.text.name }) : t('deleteActQ', { name: deleting.activity.description })}
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            const result =
              'text' in deleting
                ? await send<{ ok: true }>(`/api/company/text-templates/${deleting.text.id}`, 'DELETE')
                : await send<{ ok: true }>(`/api/company/activity-templates/${deleting.activity.id}`, 'DELETE')
            if (!result.ok) return fail(result.error)
            if ('text' in deleting) {
              const gone = deleting.text.id
              setTexts((current) => current.filter((item) => item.id !== gone))
            } else {
              const gone = deleting.activity.id
              setActivities((current) => current.filter((item) => item.id !== gone))
            }
            setDeleting(null)
          }}
        />
      ) : null}
    </div>
  )
}
