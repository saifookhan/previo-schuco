'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import { useLoadingTransition } from '@/components/ui/loading-region'
import { useRouter } from '@/i18n/navigation'

/**
 * Approving or rejecting a company-admin's invite request (super-admin). Nothing is emailed to the user before the
 * approval; afterwards the page refreshes inside its loading region (ADR 0014).
 */
export const usePendingApprovals = () => {
  const t = useTranslations('adminUsers')
  const router = useRouter()
  const { isPending, startTransition } = useLoadingTransition()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // After a decision the row stays busy until the refreshed list replaces it, so it can't be decided twice.
  const refreshing = useRef(false)

  useEffect(() => {
    if (refreshing.current && !isPending) {
      refreshing.current = false
      setBusyId(null)
    }
  }, [isPending])

  const decide = async (userId: string, action: 'approve' | 'reject') => {
    setBusyId(userId)
    setError(null)
    try {
      const response = await fetch(`/api/admin/users/${userId}/${action}`, { method: 'POST' })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        setError(data.error ? `${t('decisionFailed')}: ${data.error}` : t('decisionFailed'))
        setBusyId(null)
        return
      }
      refreshing.current = true
      startTransition(() => router.refresh())
    } catch {
      setError(t('decisionFailedUnreachable'))
      setBusyId(null)
    }
  }

  return { busyId, error, decide }
}
