'use client'

import { LOGO_MAX_BYTES, type BusinessUnit, type BusinessUnitInput, type CompanyProfile, type CompanyProfileResponse, type TextTemplate } from '@schuco/contracts'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { showToast } from '@/lib/toast'

const errorMessage = async (response: Response, fallback: string): Promise<string> => {
  const body = (await response.json().catch(() => null)) as { error?: string; issues?: { message: string }[] } | null
  return body?.issues?.[0]?.message ?? body?.error ?? fallback
}

export const send = async <T,>(url: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string }> => {
  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!response.ok) return { ok: false, error: await errorMessage(response, String(response.status)) }
    return { ok: true, data: (await response.json()) as T }
  } catch {
    return { ok: false, error: 'unreachable' }
  }
}

const orNull = (value: string) => value.trim() || null

export const emptyUnit = (): BusinessUnitInput => ({ name: '', address: null, email: null, phone: null, primaryColor: '#1E5F8C', logoDataUrl: null, userIds: [] })

export const unitInput = (unit: BusinessUnit): BusinessUnitInput => ({
  name: unit.name,
  address: unit.address,
  email: unit.email,
  phone: unit.phone,
  primaryColor: unit.primaryColor,
  logoDataUrl: unit.logoDataUrl,
  userIds: unit.userIds,
})

/** Reads a picked logo as a data URL for `onRead`; false (and nothing read) when it is over the size limit. */
export const readLogo = (file: File, onRead: (dataUrl: string) => void): boolean => {
  if (file.size > LOGO_MAX_BYTES) return false
  const reader = new FileReader()
  reader.onload = () => onRead(String(reader.result))
  reader.readAsDataURL(file)
  return true
}

/** A saved text's words without its markup, for a one-line preview. */
export const templatePreview = (template: TextTemplate) => template.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

/**
 * The company profile the printed quotes take their header, footer and sales contact from, and the saved texts:
 * what is shown and each save, which reports itself with a toast and returns whether it worked.
 */
export const useCompanySettings = (initialProfile: CompanyProfileResponse, initialTemplates: TextTemplate[] = []) => {
  const t = useTranslations('settingsCompany')
  const [data, setData] = useState(initialProfile)
  const [templates, setTemplates] = useState(initialTemplates)

  const done = <T,>(result: { ok: true; data: T } | { ok: false; error: string }, apply: (data: T) => void, quiet = false): boolean => {
    if (!result.ok) {
      showToast(t('saveFailed', { error: result.error }), 'error')
      return false
    }
    apply(result.data)
    if (!quiet) showToast(t('savedSuccessfully'))
    return true
  }

  /** The fields a company admin may change; the legal name and VAT number are the platform administrator's. */
  const saveProfile = async (form: CompanyProfile, quiet = false) =>
    done(
      await send<CompanyProfileResponse>('/api/company/profile', 'PUT', {
        fiscalAddress: orNull(form.fiscalAddress ?? ''),
        fiscalCode: orNull(form.fiscalCode ?? ''),
        sdiCode: orNull(form.sdiCode ?? ''),
        email: orNull(form.email ?? ''),
        pecEmail: orNull(form.pecEmail ?? ''),
        phone: orNull(form.phone ?? ''),
      }),
      setData,
      quiet,
    )

  const saveUnit = async (unitId: string | null, form: BusinessUnitInput) => {
    const input = { ...form, name: form.name.trim(), address: orNull(form.address ?? ''), email: orNull(form.email ?? ''), phone: orNull(form.phone ?? '') }
    return done(
      unitId
        ? await send<CompanyProfileResponse>(`/api/company/business-units/${unitId}`, 'PUT', input)
        : await send<CompanyProfileResponse>('/api/company/business-units', 'POST', input),
      setData,
    )
  }

  const removeUnit = async (unit: BusinessUnit) => done(await send<CompanyProfileResponse>(`/api/company/business-units/${unit.id}`, 'DELETE'), setData, true)

  const savePhone = async (userId: string, phone: string, quiet = false) =>
    done(await send<CompanyProfileResponse>(`/api/company/sales-contacts/${userId}`, 'PUT', { phone: orNull(phone) }), setData, quiet)

  const saveTemplate = async ({ id, name, html }: { id: string | null; name: string; html: string }) => {
    const body = { name: name.trim(), html }
    return done(
      id ? await send<TextTemplate>(`/api/company/text-templates/${id}`, 'PUT', body) : await send<TextTemplate>('/api/company/text-templates', 'POST', body),
      (saved) => setTemplates((current) => [...current.filter((tpl) => tpl.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name))),
    )
  }

  const removeTemplate = async (template: TextTemplate) =>
    done(await send<{ ok: true }>(`/api/company/text-templates/${template.id}`, 'DELETE'), () => setTemplates((current) => current.filter((tpl) => tpl.id !== template.id)), true)

  return { data, templates, saveProfile, saveUnit, removeUnit, savePhone, saveTemplate, removeTemplate }
}

export type CompanySettingsModel = ReturnType<typeof useCompanySettings>
