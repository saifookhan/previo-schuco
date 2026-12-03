'use client'

import { useEffect, useRef, useState } from 'react'

import type { FamilyVersionComparison, FamilyVersionsResponse } from '@schuco/contracts'

type Graph = Omit<FamilyVersionsResponse, 'steps'>

/** Which lane of the graph a family is in: its own chain, the original it was copied from, or a copy. */
export const laneOf = (graph: Graph, id: string) =>
  graph.versions.some((v) => v.id === id)
    ? 'main'
    : graph.origin?.id === id
      ? 'origin'
      : `branch-${graph.branches.findIndex((b) => b.versions.some((v) => v.id === id))}`

/** Ids of everything in the graph the base can be compared with. */
const graphIds = (graph: Graph) => [
  ...graph.versions.map((v) => v.id),
  ...graph.branches.flatMap((b) => b.versions.map((v) => v.id)),
  ...(graph.origin ? [graph.origin.id] : []),
]

/**
 * What the version being viewed (`familyId`) is compared with, and that comparison: `initialCompareId` when the
 * graph has it, else the version before, else the one after, else where it was copied from, else a copy. Also loads
 * the change counts along every edge of the graph, after the page, since they compare every version.
 */
export const useFamilyComparison = (familyId: string, graph: Graph, initialCompareId?: string) => {
  const [compareId, setCompareId] = useState<string>(() => {
    if (initialCompareId && initialCompareId !== familyId && graphIds(graph).includes(initialCompareId)) return initialCompareId
    const { versions } = graph
    const baseIndex = versions.findIndex((v) => v.id === familyId)
    return (versions[baseIndex - 1] ?? versions[baseIndex + 1] ?? graph.origin ?? graph.branches[0]?.versions[0])?.id ?? ''
  })
  const [comparison, setComparison] = useState<FamilyVersionComparison | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [steps, setSteps] = useState<FamilyVersionsResponse['steps']>([])
  const latestRequest = useRef(0)

  useEffect(() => {
    let current = true
    fetch(`/api/product-families/${familyId}/versions?steps=true`, { cache: 'no-store' })
      .then((response) => (response.ok ? (response.json() as Promise<FamilyVersionsResponse>) : null))
      .then((result) => current && result && setSteps(result.steps))
      .catch(() => undefined)
    return () => {
      current = false
    }
  }, [familyId])

  useEffect(() => {
    if (!compareId) return
    const requestNumber = ++latestRequest.current
    const isCurrent = () => requestNumber === latestRequest.current
    setLoading(true)
    setError(false)
    fetch(`/api/product-families/${familyId}/compare/${compareId}`, { cache: 'no-store' })
      .then(async (response) => {
        if (!isCurrent()) return
        if (!response.ok) throw new Error(String(response.status))
        const result = (await response.json()) as FamilyVersionComparison
        if (!isCurrent()) return
        setComparison(result)
      })
      .catch(() => isCurrent() && setError(true))
      .finally(() => isCurrent() && setLoading(false))
  }, [familyId, compareId])

  return { compareId, setCompareId, comparison, loading, error, steps }
}
