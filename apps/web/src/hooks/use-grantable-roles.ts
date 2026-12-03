'use client'

import { useRef, useState } from 'react'

import type { GrantableRolesResponse } from '@schuco/contracts'

/**
 * The roles the caller may grant, fetched when a user dialog opens — from the server, so custom roles a super-admin
 * adds show up. A slow response from an earlier opening is ignored.
 */
export const useGrantableRoles = () => {
  const [roles, setRoles] = useState<GrantableRolesResponse['roles']>([])
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const latest = useRef(0)

  const load = async (): Promise<GrantableRolesResponse['roles'] | null> => {
    const request = ++latest.current
    setState('loading')
    try {
      const response = await fetch('/api/roles', { cache: 'no-store' })
      const data = response.ok ? ((await response.json()) as GrantableRolesResponse) : null
      if (request !== latest.current) return null
      setRoles(data?.roles ?? [])
      setState(data ? 'ready' : 'failed')
      return data?.roles ?? null
    } catch {
      if (request === latest.current) setState('failed')
      return null
    }
  }

  return { roles, state, load }
}
