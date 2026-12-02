'use client'

import { useEffect, useRef, useState } from 'react'

import { useLoadingTransition } from '@/components/ui/loading-region'
import { useRouter } from '@/i18n/navigation'
import { productFamilyFiltersToParams, type ProductFamilyFilters } from '@schuco/contracts'

/**
 * The product families list's filters, kept in the URL's search params (the server page filters from them), so
 * filtered lists can be shared and Back works. The returned `filters` update on every change right away, then
 * follow the URL once the page has re-rendered (and on Back/forward), so nothing snaps back meanwhile.
 */
export const useProductFamilyFilters = ({ filters: fromUrl, tab, basePath }: { filters: ProductFamilyFilters; tab: 'own' | 'shared'; basePath: string }) => {
  const router = useRouter()
  // The list below shows the reload (ADR 0014).
  const { isPending: pending, startTransition } = useLoadingTransition()
  const [filters, setFilters] = useState(fromUrl)
  const [q, setQ] = useState(fromUrl.q)
  /** Filters (as a query string) of the last navigation started here and still awaited. */
  const awaitedKey = useRef<string | null>(null)
  const urlKey = productFamilyFiltersToParams(fromUrl).toString()
  // Keyed on `urlKey` (the filters' content), not the `fromUrl` object, which is new on every render.
  useEffect(() => {
    if (awaitedKey.current !== null && urlKey !== awaitedKey.current) {
      return // an earlier change of ours landing while a newer one is on its way — keep showing the newer one
    }
    awaitedKey.current = null
    setFilters(fromUrl)
    // The URL's search text replaces the box only when it isn't what's typed there (Back, a link,
    // Clear) — so keystrokes made while a search loads, and a trailing space, are kept.
    setQ((typed) => (typed.trim() === fromUrl.q ? typed : fromUrl.q))
  }, [urlKey])

  /** Each filter change is a history entry (Back undoes it); search typing replaces its own entry instead. */
  const apply = (next: ProductFamilyFilters, history: 'push' | 'replace' = 'push') => {
    setFilters(next)
    const params = productFamilyFiltersToParams(next)
    if (params.toString() === urlKey) return // already showing this — no navigation to wait for
    awaitedKey.current = params.toString()
    if (tab === 'shared') params.set('tab', 'shared')
    const query = params.toString()
    const href = `${basePath}${query ? `?${query}` : ''}`
    startTransition(() => (history === 'push' ? router.push(href, { scroll: false }) : router.replace(href, { scroll: false })))
  }
  const set = <K extends keyof ProductFamilyFilters>(key: K, value: ProductFamilyFilters[K]) => apply({ ...filters, [key]: value })

  // Search applies while typing, after a short pause. `latest` keeps the timer from using stale filters.
  const latest = useRef(filters)
  latest.current = filters
  useEffect(() => {
    if (q.trim() === filters.q) return
    const timer = setTimeout(() => apply({ ...latest.current, q: q.trim() }, latest.current.q ? 'replace' : 'push'), 300)
    return () => clearTimeout(timer)
    // Re-runs only when the typed text changes; `apply` and the filters are read fresh via `latest`.
  }, [q])

  return { filters, q, setQ, apply, set, pending }
}
