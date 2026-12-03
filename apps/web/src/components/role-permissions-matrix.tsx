'use client'

import * as Popover from '@radix-ui/react-popover'
import { Info, Loader2, Lock } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { permissionKey, useRolePermissions } from '@/hooks/use-role-permissions'
import { cn } from '@/lib/utils'
import type { RolePermissionsResponse } from '@schuco/contracts'

/**
 * Info icon next to a role's name; clicking it shows the role's description. The popover is
 * portalled out of the scrolling table, so it never clips or widens it, and flips at screen edges.
 */
const RoleDescriptionHint = ({ roleName, description, label }: { roleName: string; description: string; label: string }) => (
  <Popover.Root>
    <Popover.Trigger
      aria-label={label}
      className="rounded-full text-slate-400 hover:text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 data-[state=open]:text-slate-700"
    >
      <Info className="h-3.5 w-3.5" />
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content
        side="bottom"
        align="center"
        sideOffset={8}
        collisionPadding={16}
        className="z-50 w-64 rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-xs leading-snug text-slate-600 shadow-lg focus:outline-none"
      >
        <p className="mb-0.5 font-medium text-slate-900">{roleName}</p>
        {description}
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>
)

/** Global role × permission editor (super-admin). Cells that the API would reject are locked here too. */
export const RolePermissionsMatrix = ({ initial }: { initial: RolePermissionsResponse }) => {
  const t = useTranslations('settingsAccessRights')
  const { dirty, isDefault, saving, message, roleDescription, lockReason, isAllowed, toggle, discard, save } = useRolePermissions(initial)

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle>{t('permissionMatrix')}</CardTitle>
        {isDefault ? <p className="mt-1 text-xs text-slate-500">{t('usingDefaults')}</p> : null}
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="px-6 py-3 text-left font-medium text-slate-500">{t('permissionHeader')}</th>
                {initial.roles.map((role) => (
                  <th key={role.id} className="px-4 py-3 text-center font-medium text-slate-700">
                    <span className="inline-flex items-center gap-1">
                      {role.name}
                      <RoleDescriptionHint
                        roleName={role.name}
                        description={roleDescription(role)}
                        label={t('roleInfo', { role: role.name })}
                      />
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {initial.permissions.map((permission) => (
                <tr key={permission} className="border-b border-slate-50">
                  <td className="px-6 py-3">
                    <p className="font-medium text-slate-900">{t(`permissionLabels.${permissionKey(permission)}`)}</p>
                    <p className="text-xs text-slate-500">{t(`permissionHints.${permissionKey(permission)}`)}</p>
                  </td>
                  {initial.roles.map((role) => {
                    const allowed = isAllowed(role.id, permission)
                    const lock = lockReason(role.id, permission)
                    return (
                      <td key={role.id} className="px-4 py-3 text-center">
                        <button
                          type="button"
                          disabled={lock !== null || saving}
                          title={lock ?? undefined}
                          onClick={() => toggle(role.id, permission)}
                          className={cn(
                            'mx-auto flex h-8 w-8 items-center justify-center rounded-md border text-xs font-bold transition-colors',
                            allowed
                              ? 'border-green-200 bg-green-100 text-green-700'
                              : 'border-slate-200 bg-slate-50 text-slate-400',
                            lock === null
                              ? allowed
                                ? 'hover:bg-green-200'
                                : 'hover:bg-slate-100'
                              : 'cursor-not-allowed opacity-70',
                          )}
                          aria-label={`${role.name} — ${t(`permissionLabels.${permissionKey(permission)}`)}: ${allowed ? t('allowed') : t('denied')}`}
                        >
                          {lock !== null && allowed ? <Lock className="h-3.5 w-3.5" /> : allowed ? '✓' : '—'}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-6 py-4">
          <p className="text-xs text-slate-500">{t('capabilityNote')}</p>
          <div className="flex items-center gap-3">
            {message ? (
              <span className={cn('text-xs', message.kind === 'ok' ? 'text-green-700' : 'text-red-600')}>
                {message.text}
              </span>
            ) : null}
            <Button type="button" variant="outline" disabled={!dirty || saving} onClick={discard}>
              {t('discard')}
            </Button>
            <Button type="button" disabled={!dirty || saving} className="gap-2" onClick={() => void save()}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {saving ? t('saving') : t('saveChanges')}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
