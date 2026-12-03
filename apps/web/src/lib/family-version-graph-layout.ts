import type { FamilyVersionSummary, FamilyVersionsResponse } from '@schuco/contracts'

/** One row of the version graph: the family it was copied from, its own chain, or a copy (`branch`: which one). */
export type GraphLane = { key: string; kind: 'origin' | 'main' | 'branch'; branch: number; name: string; versions: FamilyVersionSummary[] }
export type GraphPoint = { x: number; y: number; lane: GraphLane; version: FamilyVersionSummary }

/**
 * Lays a family's version graph out like a git graph: the original on top, the family's own chain, then one lane
 * per copy; every version in its own column, in the order they were made. `place` turns a column and lane index
 * into a position. Edges are the API's (version → next version, original → copy) between the placed points.
 */
export const versionGraphLayout = (graph: Omit<FamilyVersionsResponse, 'steps'>, place: (column: number, lane: number) => { x: number; y: number }) => {
  const lanes: GraphLane[] = [
    ...(graph.origin ? [{ key: 'origin', kind: 'origin' as const, branch: -1, name: graph.origin.name, versions: [graph.origin] }] : []),
    { key: 'main', kind: 'main', branch: -1, name: graph.versions[graph.versions.length - 1]?.name ?? '', versions: graph.versions },
    ...graph.branches.map((branch, i) => ({
      key: branch.versions[0]?.id ?? String(i),
      kind: 'branch' as const,
      branch: i,
      name: branch.versions[branch.versions.length - 1]?.name ?? '',
      versions: branch.versions,
    })),
  ]
  const ordered = lanes.flatMap((lane) => lane.versions).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const column = new Map(ordered.map((v, i) => [v.id, i]))
  const points = new Map<string, GraphPoint>()
  lanes.forEach((lane, laneIndex) => lane.versions.forEach((version) => points.set(version.id, { ...place(column.get(version.id) ?? 0, laneIndex), lane, version })))
  const edges = graph.edges.flatMap(({ fromId, toId }) => {
    const from = points.get(fromId)
    const to = points.get(toId)
    return from && to ? [{ from, to }] : []
  })
  return { lanes, points, edges, columns: ordered.length }
}
