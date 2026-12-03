'use client'

import { useMemo, useState } from 'react'

import type { AdminUserDto } from '@schuco/contracts'

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name)

/** Narrows the platform user list already loaded on Admin → Users: by name or email, company, role and status. */
export const useAdminUsersFilter = (users: AdminUserDto[]) => {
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
      return name.includes(needle) || user.email.toLowerCase().includes(needle) || user.company.name.toLowerCase().includes(needle)
    })
  }, [users, query, companyId, roleId, status])

  const filtering = query.trim() !== '' || companyId !== '' || roleId !== '' || status !== ''

  const clear = () => {
    setQuery('')
    setCompanyId('')
    setRoleId('')
    setStatus('')
  }

  return { query, setQuery, companyId, setCompanyId, roleId, setRoleId, status, setStatus, companies, roles, filtered, filtering, clear }
}
