'use client'

import { Search, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { activeCapabilityKeys } from '@/lib/company-capabilities'
import type { AdminUserDto } from '@schuco/contracts'

const SELECT_CLASS =
  'h-9 w-full rounded-md border border-slate-700 bg-slate-950 px-2 text-sm text-slate-100 [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-brand'

const STATUSES = ['active', 'inactive', 'pending_approval', 'invited', 'invite_failed'] as const

interface AdminUsersDirectoryProps {
  users: AdminUserDto[]
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

/** Narrows the platform user list already loaded on Admin → Users. */
export const AdminUsersDirectory = ({ users }: AdminUsersDirectoryProps) => {
  const t = useTranslations('adminUsers')
  const tCompanies = useTranslations('adminCompanies')
  const tStatus = useTranslations('settingsUsers.statusValue')
  const [query, setQuery] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [roleId, setRoleId] = useState('')
  const [status, setStatus] = useState('')

  const companies = useMemo(() => {
    const seen = new Map<string, string>()
    for (const user of users) seen.set(user.company.id, user.company.name)
    return [...seen.entries()].map(([id, name]) => ({ id, name })).sort(byName)
  }, [users])

  const roles = useMemo(() => {
    const seen = new Map<string, string>()
    for (const user of users) {
      for (const role of user.roles) seen.set(role.id, role.name)
    }
    return [...seen.entries()].map(([id, name]) => ({ id, name })).sort(byName)
  }, [users])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return users.filter((user) => {
      if (companyId && user.company.id !== companyId) return false
      if (roleId && !user.roles.some((role) => role.id === roleId)) return false
      if (status && user.status !== status) return false
      if (!needle) return true
      const name = user.name?.toLowerCase() ?? ''
      return name.includes(needle) || user.email.toLowerCase().includes(needle)
    })
  }, [users, query, companyId, roleId, status])

  const filtering = query.trim() !== '' || companyId !== '' || roleId !== '' || status !== ''

  const clear = () => {
    setQuery('')
    setCompanyId('')
    setRoleId('')
    setStatus('')
  }

  return (
    <Card className="border-slate-800 bg-slate-900">
      <CardHeader className="flex flex-row items-center justify-between gap-3 border-slate-800">
        <CardTitle className="text-white">
          {filtering ? t('usersCountFiltered', { count: filtered.length, total: users.length }) : t('usersCount', { count: users.length })}
        </CardTitle>
        {filtering ? (
          <button type="button" onClick={clear} className="flex items-center gap-1 text-sm text-slate-400 hover:text-white">
            <X className="h-3.5 w-3.5" />
            {t('clearFilters')}
          </button>
        ) : null}
      </CardHeader>
      <CardContent className="p-0">
        <div className="grid gap-3 border-b border-slate-800 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <Label htmlFor="admin-users-search" className="text-slate-400">
              {t('search')}
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                id="admin-users-search"
                type="search"
                value={query}
                maxLength={200}
                placeholder={t('searchPlaceholder')}
                onChange={(event) => setQuery(event.target.value)}
                className="h-9 border-slate-700 bg-slate-950 pl-8 text-slate-100 placeholder:text-slate-500"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="admin-users-company" className="text-slate-400">
              {t('company')}
            </Label>
            <select id="admin-users-company" className={SELECT_CLASS} value={companyId} onChange={(event) => setCompanyId(event.target.value)}>
              <option value="">{t('allCompanies')}</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="admin-users-role" className="text-slate-400">
              {t('roleLabel')}
            </Label>
            <select id="admin-users-role" className={SELECT_CLASS} value={roleId} onChange={(event) => setRoleId(event.target.value)}>
              <option value="">{t('allRoles')}</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="admin-users-status" className="text-slate-400">
              {t('status')}
            </Label>
            <select id="admin-users-status" className={SELECT_CLASS} value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">{t('allStatuses')}</option>
              {STATUSES.map((value) => (
                <option key={value} value={value}>
                  {tStatus(value)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-left text-slate-400">
                <th className="px-6 py-3 font-medium">{t('name')}</th>
                <th className="px-6 py-3 font-medium">{t('email')}</th>
                <th className="px-6 py-3 font-medium">{t('company')}</th>
                <th className="px-6 py-3 font-medium">{t('role')}</th>
                <th className="px-6 py-3 font-medium">{t('status')}</th>
                <th className="px-6 py-3 font-medium">{t('cognitoSub')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((user) => (
                <tr key={user.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                  <td className="px-6 py-4 font-medium text-white">{user.name ?? '—'}</td>
                  <td className="px-6 py-4 text-slate-300">{user.email}</td>
                  <td className="px-6 py-4 text-slate-300">
                    <div>{user.company.name}</div>
                    <div className="text-xs text-slate-500">
                      {activeCapabilityKeys(user.company.capabilities)
                        .map((key) => tCompanies(`typeValue.${key}`))
                        .join(', ')}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    {user.roles.map((role) => (
                      <Badge key={role.id} className="mr-1">
                        {role.name}
                      </Badge>
                    ))}
                  </td>
                  <td className="px-6 py-4">
                    <Badge
                      variant={user.status === 'active' ? 'success' : user.status === 'pending_approval' ? 'warning' : 'muted'}
                    >
                      {tStatus(user.status)}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 font-mono text-xs text-slate-500">{user.cognitoSub}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 ? (
            <p className="px-6 py-8 text-sm text-slate-500">{filtering ? t('noUsersMatch') : t('noUsersFound')}</p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
