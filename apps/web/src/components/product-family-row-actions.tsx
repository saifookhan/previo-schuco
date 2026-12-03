'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { Copy, Loader2, Trash2, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { ProductFamilyDetailsFields } from '@/components/product-family-details-fields'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useLoadingTransition } from '@/components/ui/loading-region'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/hooks/use-auth'
import { useFamilyCopy } from '@/hooks/use-family-copy'
import { useRouter } from '@/i18n/navigation'
import { showToast } from '@/lib/toast'

interface ProductFamilyRowActionsProps {
  familyId: string
  familyName: string
  isPublished: boolean
  /** Whether the family is ready for invoicing — the copy dialog starts from it. */
  readyForInvoicing: boolean
  /** The family's dates, which the copy dialog starts from. */
  validity: { priceValidFrom: string | null; priceValidTo: string | null }
  /** Where to navigate after a successful delete. Omit to just refresh in place (list page); pass the list route from the detail page, since staying put would 404. */
  redirectAfterDeleteHref?: string
  /** The family page shows every action. The list keeps duplicate on the row and delete in the expanded row. */
  showPublish?: boolean
  showDuplicate?: boolean
  showDelete?: boolean
  /** Delete with its name, for the expanded row. The family page keeps the icon. */
  labeledDelete?: boolean
}

/**
 * Publish/unpublish toggle + duplicate + delete, shared by the list and detail pages.
 * Duplicate opens a dialog for the copy's name, price validity and publish choice first.
 */
export const ProductFamilyRowActions = ({
  familyId,
  familyName,
  isPublished,
  readyForInvoicing,
  validity,
  redirectAfterDeleteHref,
  showPublish = true,
  showDuplicate = true,
  showDelete = true,
  labeledDelete = false,
}: ProductFamilyRowActionsProps) => {
  const t = useTranslations('productFamilyActions')
  const router = useRouter()
  // Refreshes run in the table's loading region, so the list shows it is reloading (ADR 0014).
  const { startTransition } = useLoadingTransition()
  const { user, can } = useAuth()
  const [busyAction, setBusyAction] = useState<'publish' | 'delete' | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const copy = useFamilyCopy({ familyId, familyName, validity, readyForInvoicing, hrefOf: (id) => `/app/product-families/${id}` })

  if (!user || !can('catalog.edit')) {
    return null
  }

  const togglePublish = async () => {
    setBusyAction('publish')
    try {
      await fetch(`/api/product-families/${familyId}/publish`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: !isPublished }),
      })
      startTransition(() => router.refresh())
    } finally {
      setBusyAction(null)
    }
  }

  const confirmDelete = async () => {
    setBusyAction('delete')
    try {
      const response = await fetch(`/api/product-families/${familyId}`, { method: 'DELETE' })
      if (response.ok) {
        showToast(t('deleteSuccess', { name: familyName }))
        setConfirmingDelete(false)
        if (redirectAfterDeleteHref) {
          router.push(redirectAfterDeleteHref)
        }
        startTransition(() => router.refresh())
      } else {
        showToast(t('deleteFailed'), 'error')
        setConfirmingDelete(false)
      }
    } catch {
      showToast(t('deleteFailed'), 'error')
      setConfirmingDelete(false)
    } finally {
      setBusyAction(null)
    }
  }

  return (
    <>
      <div className="flex items-center gap-2">
        {showPublish ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busyAction !== null || copy.saving}
            onClick={() => void togglePublish()}
          >
            {busyAction === 'publish' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
            {isPublished ? t('unpublish') : t('publish')}
          </Button>
        ) : null}
        {showDuplicate ? (
          <Button
            type="button"
            variant="icon"
            size="icon"
            disabled={busyAction !== null || copy.saving}
            aria-label={t('duplicate')}
            title={t('duplicate')}
            onClick={() => copy.start()}
          >
            <Copy className="h-3.5 w-3.5" />
          </Button>
        ) : null}
        {showDelete ? (
          <Button
            type="button"
            variant={labeledDelete ? 'outline' : 'icon'}
            size={labeledDelete ? 'sm' : 'icon'}
            disabled={busyAction !== null || copy.saving}
            aria-label={t('delete')}
            title={t('delete')}
            className="hover:border-red-300 hover:bg-red-50 hover:text-red-600"
            onClick={() => setConfirmingDelete(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {labeledDelete ? t('delete') : null}
          </Button>
        ) : null}
      </div>

      <Dialog.Root
        open={copy.details !== null}
        onOpenChange={(open) => (!open ? copy.close() : undefined)}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/60" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[60] max-h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-xl bg-white p-5 shadow-xl focus:outline-none">
            {copy.details ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void copy.save()
                }}
                className="space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <Dialog.Title className="text-lg font-semibold text-slate-900">{t('copyTitle', { name: familyName })}</Dialog.Title>
                    <Dialog.Description className="mt-1 text-sm text-slate-500">{t('copyHint')}</Dialog.Description>
                  </div>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label={t('cancel')}
                      className="rounded p-1 text-slate-400 hover:text-slate-600"
                      disabled={copy.saving}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                <ProductFamilyDetailsFields
                  idPrefix={`copy-${familyId}`}
                  details={copy.details}
                  dateError={copy.dateError}
                  onChange={(update) => copy.update((current) => ({ ...current, ...update(current) }))}
                  nameHint={t('copyNameHint')}
                />

                {copy.error ? <p className="text-sm text-red-600">{copy.error}</p> : null}

                <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                  <Dialog.Close asChild>
                    <Button type="button" variant="outline" disabled={copy.saving}>
                      {t('cancel')}
                    </Button>
                  </Dialog.Close>
                  <Button
                    type="submit"
                    className="gap-2"
                    disabled={copy.saving || copy.dateError !== null || copy.details.name.trim() === ''}
                  >
                    {copy.saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {copy.saving ? t('copySaving') : t('copySave')}
                  </Button>
                </div>
              </form>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <ConfirmDialog
        open={confirmingDelete}
        title={t('deleteConfirmTitle')}
        description={t('deleteConfirmDescription', { name: familyName })}
        confirmLabel={t('delete')}
        cancelLabel={t('cancel')}
        busy={busyAction === 'delete'}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setConfirmingDelete(false)}
      />
    </>
  )
}

/**
 * Published / draft on the families list: a switch for whoever may change it, the badge otherwise.
 * Saves through the same request as the button on the family page.
 */
export const ProductFamilyPublishSwitch = ({
  familyId,
  familyName,
  isPublished,
  canEdit,
}: {
  familyId: string
  familyName: string
  isPublished: boolean
  /** False for a family shared by another company — only the owner publishes it. */
  canEdit: boolean
}) => {
  const t = useTranslations('productFamilyActions')
  const tList = useTranslations('productFamilies')
  const router = useRouter()
  const { startTransition } = useLoadingTransition()
  const { can } = useAuth()
  const [value, setValue] = useState(isPublished)
  const [saving, setSaving] = useState(false)
  useEffect(() => setValue(isPublished), [isPublished])

  if (!canEdit || !can('catalog.edit')) {
    return <Badge variant={isPublished ? 'success' : 'muted'}>{isPublished ? tList('published') : tList('draft')}</Badge>
  }

  const change = async (next: boolean) => {
    setValue(next)
    setSaving(true)
    try {
      const response = await fetch(`/api/product-families/${familyId}/publish`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublished: next }),
      })
      if (!response.ok) {
        setValue(!next)
        showToast(t('publishFailed', { name: familyName }), 'error')
        return
      }
      startTransition(() => router.refresh())
    } catch {
      setValue(!next)
      showToast(t('publishFailed', { name: familyName }), 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Switch
      checked={value}
      disabled={saving}
      label={t('publishedOf', { name: familyName })}
      onCheckedChange={(next) => void change(next)}
    />
  )
}
