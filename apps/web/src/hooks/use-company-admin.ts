'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { useLoadingTransition } from '@/components/ui/loading-region'
import { useRouter } from '@/i18n/navigation'
import { hasAnyCapability } from '@/lib/company-capabilities'
import { showToast } from '@/lib/toast'
import type { CompanyCapabilities, CompanyDto } from '@schuco/contracts'

const DEFAULT_CAPABILITIES: CompanyCapabilities = { platform: false, manufacturer: false, supplier: false, client: true }

export interface CompanyForm {
  capabilities: CompanyCapabilities
  name: string
  vatNumber: string
}

/**
 * Creating a company (`company` null) or editing one, for the super-admin's companies panel. The list refreshes
 * in its loading region afterwards (ADR 0014).
 */
export const useCompanyForm = (company: CompanyDto | null) => {
  // `open` may name the company itself (one dialog for every row): the hook's own `company` updates a render later.
  const t = useTranslations('adminCompanies')
  const router = useRouter()
  const { startTransition } = useLoadingTransition()
  const [form, setForm] = useState<CompanyForm | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const open = (target: CompanyDto | null = company) => {
    setForm(target ? { capabilities: target.capabilities, name: target.name, vatNumber: target.vatNumber } : { capabilities: DEFAULT_CAPABILITIES, name: '', vatNumber: '' })
    setError(null)
  }
  const close = () => {
    if (!saving) setForm(null)
  }
  const update = (patch: Partial<CompanyForm>) => setForm((current) => (current ? { ...current, ...patch } : current))

  const save = async () => {
    if (!form) return
    if (!form.name.trim() || !form.vatNumber.trim()) {
      setError(t('createRequired'))
      return
    }
    if (!hasAnyCapability(form.capabilities)) {
      setError(t('capabilityRequired'))
      return
    }
    const failed = company ? t('saveFailed') : t('createFailed')
    setSaving(true)
    setError(null)
    try {
      const response = await fetch(company ? `/api/admin/companies/${company.id}` : '/api/admin/companies', {
        method: company ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = (await response.json().catch(() => ({}))) as { company?: CompanyDto; error?: string }
      if (!response.ok || !data.company) {
        setError(data.error ? `${failed}: ${data.error}` : failed)
        return
      }
      setForm(null)
      startTransition(() => router.refresh())
    } catch {
      setError(company ? t('saveFailedUnreachable') : t('createFailedUnreachable'))
    } finally {
      setSaving(false)
    }
  }

  return { form, saving, error, open, close, update, save }
}

/** Activating or deactivating a company (deactivating blocks all its users from signing in). */
export const useCompanyActive = (company: CompanyDto) => {
  const t = useTranslations('adminCompanies')
  const router = useRouter()
  const { startTransition } = useLoadingTransition()
  const [toggling, setToggling] = useState(false)

  const toggle = async () => {
    setToggling(true)
    try {
      const response = await fetch(`/api/admin/companies/${company.id}/active`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !company.isActive }),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        showToast(data.error ? `${t('saveFailed')}: ${data.error}` : t('saveFailed'), 'error')
        return
      }
      startTransition(() => router.refresh())
    } catch {
      showToast(t('saveFailedUnreachable'), 'error')
    } finally {
      setToggling(false)
    }
  }

  return { toggling, toggle }
}
