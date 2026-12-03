'use client'

import { useTranslations } from 'next-intl'
import { useMemo, useState, type KeyboardEvent } from 'react'

import { sideLabels, truncate, useFamilyChangeText } from '@/components/family-change-tree'
import { PendingLink } from '@/components/ui/pending-link'
import { laneOf, useFamilyComparison } from '@/hooks/use-family-comparison'
import { versionGraphLayout } from '@/lib/family-version-graph-layout'
import { priceValidityStatus, type FamilyChangeKind, type FamilyChangeNode, type FamilyVersionComparison, type FamilyVersionSummary, type FamilyVersionsResponse } from '@schuco/contracts'

import { Euro, Plus, Text, Trash } from '../icons'

type Graph = Omit<FamilyVersionsResponse, 'steps'>

/** The family being viewed in the accent colour; the family it was copied from and its copies muted. */
const MAIN = 'var(--ac)'
const OTHER = 'var(--fg3)'

const LABEL_WIDTH = 200
const COLUMN = 170
const LANE = 140
const TOP = 40

type Xy = { x: number; y: number }

/** A point on the cubic curve from `a` to `d` with controls `b` and `c`, `t` of the way along. */
const onCurve = (a: Xy, b: Xy, c: Xy, d: Xy, t: number): Xy => {
  const u = 1 - t
  const at = (k: 'x' | 'y') => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]
  return { x: at('x'), y: at('y') }
}

const month = (day: string) => `${day.slice(5, 7)}/${day.slice(0, 4)}`

/** The design's version graph: one lane per family (this one, its original, each copy), change counts on every edge. */
const VersionGraph = ({
  graph,
  steps,
  baseId,
  compareId,
  today,
  onPick,
}: {
  graph: Graph
  steps: FamilyVersionsResponse['steps']
  baseId: string
  compareId: string
  today: string
  onPick: (id: string) => void
}) => {
  const t = useTranslations('v2.family.versions')
  /** "06/2024 – 12/2024" (or "2026" for a whole year) from the validity dates, else the year the version was made. */
  const period = ({ priceValidFrom: from, priceValidTo: to, createdAt }: FamilyVersionSummary) => {
    if (from && to) return from.slice(0, 4) === to.slice(0, 4) && from.slice(5) === '01-01' && to.slice(5) === '12-31' ? from.slice(0, 4) : `${month(from)} – ${month(to)}`
    if (from) return t('periodFrom', { month: month(from) })
    if (to) return t('periodTo', { month: month(to) })
    return createdAt.slice(0, 4)
  }
  const { lanes, points, edges, columns } = versionGraphLayout(graph, (column, lane) => ({ x: LABEL_WIDTH + 60 + column * COLUMN, y: TOP + lane * LANE }))
  // The version whose prices apply today, in this family's own chain.
  const current = graph.versions.find((v) => v.isPublished && priceValidityStatus(v, today) === 'current')?.id
  const width = LABEL_WIDTH + 60 + (columns - 1) * COLUMN + 100
  const height = TOP + (lanes.length - 1) * LANE + 70

  const onKey = (event: KeyboardEvent, id: string) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onPick(id)
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg width={width} height={height} role="group" aria-label={t('graph')} style={{ display: 'block', fontFamily: 'inherit' }}>
        {lanes.map((lane, i) => (
          <text key={lane.key} x={0} y={TOP + i * LANE + 4} fontSize={12} fill={lane.kind === 'main' ? MAIN : 'var(--fg2)'}>
            <title>{lane.name}</title>
            {truncate(lane.name, 26)}
          </text>
        ))}
        {edges.map(({ from, to }) => {
          const fork = from.y !== to.y
          const color = to.lane.kind === 'main' ? MAIN : OTHER
          const [c1, c2] = [{ x: from.x + COLUMN * 0.5, y: from.y }, { x: to.x - COLUMN * 0.5, y: to.y }]
          const d = fork ? `M${from.x},${from.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${to.x},${to.y}` : `M${from.x},${from.y} L${to.x},${to.y}`
          const step = steps.find((s) => s.fromId === from.version.id && s.toId === to.version.id)
          const changes = step
            ? [
                step.counts.added ? `+${step.counts.added}` : null,
                step.counts.economic + step.counts.description ? `~${step.counts.economic + step.counts.description}` : null,
                step.counts.removed ? `−${step.counts.removed}` : null,
              ]
                .filter(Boolean)
                .join(' ') || t('same')
            : null
          // A copy's edge says so, with what changed from the original once the counts are in.
          const label = fork ? [t('copied'), step ? changes : null].filter(Boolean).join(' · ') : changes
          // A copy's label sits on the curve near the copy, clear of the labels under the versions it passes.
          const { x: cx, y: cy } = fork ? onCurve(from, c1, c2, to, 0.72) : { x: (from.x + to.x) / 2, y: from.y }
          const pill = label ? label.length * 6.2 + 20 : 0
          return (
            <g key={`${from.version.id}-${to.version.id}`}>
              <path d={d} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" />
              {label ? (
                <g>
                  <rect x={cx - pill / 2} y={cy - 10} width={pill} height={20} rx={10} fill="var(--bg)" stroke="var(--l2)" />
                  <text x={cx} y={cy + 4} textAnchor="middle" fontSize={11} fill="var(--fg2)">
                    {label}
                  </text>
                </g>
              ) : null}
            </g>
          )
        })}
        {[...points.values()].map(({ x, y, lane, version }) => {
          const isBase = version.id === baseId
          const isTarget = version.id === compareId
          const color = lane.kind === 'main' ? MAIN : OTHER
          const first = lane.kind === 'branch' && lane.versions[0]?.id === version.id
          const copiedFrom = first && version.duplicatedFromId ? points.get(version.duplicatedFromId)?.version.version : undefined
          return (
            <g
              key={version.id}
              role={isBase ? undefined : 'button'}
              tabIndex={isBase ? undefined : 0}
              aria-pressed={isBase ? undefined : isTarget}
              aria-label={isBase ? undefined : t('compareWith', { name: version.name, version: version.version })}
              className={isBase ? undefined : 'vnode'}
              style={{ cursor: isBase ? 'default' : 'pointer', outline: 'none' }}
              onClick={isBase ? undefined : () => onPick(version.id)}
              onKeyDown={isBase ? undefined : (event) => onKey(event, version.id)}
            >
              {/* Shown on keyboard focus (v2.css), as the node itself has no outline. */}
              {isBase ? null : <circle className="vfocus" cx={x} cy={y} r={23} fill="none" stroke="var(--ac)" strokeWidth={2} />}
              {version.id === current ? <circle cx={x} cy={y} r={15} fill="none" stroke={color} strokeWidth={2} /> : null}
              {/* Outside the Current ring when the picked version is the current one. */}
              {isTarget ? <circle cx={x} cy={y} r={version.id === current ? 19 : 15} fill="none" stroke={color} strokeWidth={1.5} strokeDasharray="3 3" /> : null}
              <circle cx={x} cy={y} r={10} fill={version.isPublished ? color : 'var(--bg)'} stroke={color} strokeWidth={2.5} />
              {/* A halo in the page colour keeps the labels readable where a copy's edge passes behind them. */}
              <text x={x} y={y + 36} textAnchor="middle" fontSize={13} fill="var(--fg)" fontWeight={isBase ? 500 : 400} stroke="var(--bg)" strokeWidth={4} paintOrder="stroke">
                v{version.version}
              </text>
              <text x={x} y={y + 54} textAnchor="middle" fontSize={11} fill="var(--fg2)" stroke="var(--bg)" strokeWidth={4} paintOrder="stroke">
                {[copiedFrom !== undefined ? t('copyOf', { version: copiedFrom }) : null, isBase ? t('viewing') : null, version.isPublished ? null : t('draft'), period(version)]
                  .filter(Boolean)
                  .join(' · ')}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

type Group = 'prices' | 'lines' | 'options' | 'details'
type Row = { key: string; kind: FamilyChangeKind; group: Group; text: string; detail: string }

const KIND_ICON: Record<FamilyChangeKind, { icon: React.ReactNode; color: string }> = {
  added: { icon: <Plus size={16} />, color: 'var(--ok)' },
  removed: { icon: <Trash size={16} />, color: 'var(--er)' },
  economic: { icon: <Euro size={16} />, color: 'var(--wa)' },
  description: { icon: <Text size={16} />, color: 'var(--fg2)' },
}

/** The comparison as one row per change: added or removed lines and options, and every changed value. */
const useChangeRows = () => {
  const t = useTranslations('v2.family.versions')
  const tv = useTranslations('productFamilyVersions')
  const { changeSummary } = useFamilyChangeText()
  return (comparison: FamilyVersionComparison): Row[] => {
    const rows: Row[] = []
    const walk = (node: FamilyChangeNode, section: Exclude<Group, 'prices'>, path: string[]) => {
      if (node.type === 'section') {
        node.children.forEach((child) => walk(child, node.id, path))
        return
      }
      const owner = path.join(': ')
      if (node.type === 'item') {
        const name = [...path, node.name].join(': ')
        if (node.kind) {
          const what = section === 'lines' && path.length === 0 ? 'Line' : 'Option'
          rows.push({ key: node.id, kind: node.kind, group: section, text: t(`${node.kind}${what}`, { name }), detail: node.kind === 'added' ? t('new') : '—' })
          return
        }
        node.children.forEach((child) => walk(child, section, [...path, node.name]))
        return
      }
      if (node.type === 'link') {
        rows.push({ key: node.id, kind: node.kind, group: section, text: `${owner}: ${tv(node.kind === 'added' ? 'offersNow' : 'offersNoLonger', { name: node.name })}`, detail: '' })
        return
      }
      const field = tv(`fields.${node.field}`)
      rows.push({
        key: node.id,
        kind: node.kind,
        group: node.kind === 'economic' ? 'prices' : section,
        text: owner ? `${owner} · ${field}` : field,
        detail: changeSummary(node),
      })
    }
    comparison.changes.forEach((node) => walk(node, 'details', []))
    return rows
  }
}

const GROUPS: Group[] = ['prices', 'lines', 'options', 'details']

/** What changed between the two versions, filtered to prices, lines, options or details. */
const ChangeList = ({ comparison, sameFamily, loading, error }: { comparison: FamilyVersionComparison | null; sameFamily: boolean; loading: boolean; error: boolean }) => {
  const t = useTranslations('v2.family.versions')
  const tv = useTranslations('productFamilyVersions')
  const toRows = useChangeRows()
  const [picked, setPicked] = useState<Group | 'all'>('all')
  // eslint-disable-next-line react-hooks/exhaustive-deps -- toRows only changes with the locale, which reloads the page.
  const rows = useMemo(() => (comparison ? toRows(comparison) : []), [comparison])
  const counts = useMemo(() => {
    const byGroup: Record<Group, number> = { prices: 0, lines: 0, options: 0, details: 0 }
    for (const row of rows) byGroup[row.group] += 1
    return byGroup
  }, [rows])
  const count = (key: Group) => counts[key]
  // A filter the new comparison has nothing for falls back to everything.
  const group = picked !== 'all' && counts[picked] === 0 ? 'all' : picked
  const shown = group === 'all' ? rows : rows.filter((row) => row.group === group)
  // While another pair loads, or when it failed, the heading doesn't name the previous pair.
  const labels = comparison && !loading && !error ? sideLabels(comparison, sameFamily) : null

  return (
    <div className="col">
      <div className="row" style={{ marginBottom: 8, minHeight: 40 }}>
        <h2 className="h2 sp">{labels ? t('comparing', labels) : t('title')}</h2>
        {rows.length > 0 ? (
          <div className="seg sm" role="tablist">
            {(['all', ...GROUPS] as const)
              .filter((key) => key === 'all' || count(key) > 0)
              .map((key) => (
                <button key={key} type="button" role="tab" aria-selected={group === key} className={group === key ? 'on' : undefined} style={{ font: 'inherit', cursor: 'pointer' }} onClick={() => setPicked(key)}>
                  {t(`groups.${key}`)} <span className="m">{key === 'all' ? rows.length : count(key)}</span>
                </button>
              ))}
          </div>
        ) : null}
      </div>
      <div className="lst" aria-busy={loading}>
        {error ? <div className="lr s m">{tv('error')}</div> : null}
        {!error && loading && !comparison ? <div className="lr s m">{tv('loading')}</div> : null}
        {labels && rows.length === 0 ? <div className="lr s m">{tv('noChanges', labels)}</div> : null}
        {!error
          ? shown.map((row) => (
              <div key={row.key} className="lr" style={{ minHeight: 52, opacity: loading ? 0.5 : 1 }}>
                <span style={{ width: 28, display: 'inline-flex', color: KIND_ICON[row.kind].color }} title={tv(`kinds.${row.kind}`)}>
                  {KIND_ICON[row.kind].icon}
                </span>
                <span className="sp ell">{row.text}</span>
                <span className="s m num ell" style={{ maxWidth: '45%', textAlign: 'right' }} title={row.detail}>
                  {row.detail}
                </span>
              </div>
            ))
          : null}
      </div>
    </div>
  )
}

/** The design's Versions tab: the version graph in a card, then what changed between the viewed and the picked version. */
export const VersionsTab = ({ familyId, graph, initialCompareId, today }: { familyId: string; graph: Graph; initialCompareId?: string; today: string }) => {
  const t = useTranslations('v2.family.versions')
  const { compareId, setCompareId, comparison, loading, error, steps } = useFamilyComparison(familyId, graph, initialCompareId)
  const dot = (style: React.CSSProperties) => <span style={{ width: 9, height: 9, borderRadius: '50%', display: 'inline-block', ...style }} />

  return (
    <div className="col" style={{ gap: 24 }}>
      <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="row" style={{ gap: 16, flexWrap: 'wrap' }}>
          <span className="s m sp">{t('hint')}</span>
          <span className="row xs m" style={{ gap: 6 }}>
            {dot({ background: MAIN })}
            {t('legendFamily')}
          </span>
          <span className="row xs m" style={{ gap: 6 }}>
            {dot({ background: OTHER })}
            {t('legendCopies')}
          </span>
          <span className="row xs m" style={{ gap: 6 }}>
            {dot({ boxShadow: `inset 0 0 0 2px ${MAIN}` })}
            {t('legendCurrent')}
          </span>
        </div>
        <VersionGraph graph={graph} steps={steps} baseId={familyId} compareId={compareId} today={today} onPick={setCompareId} />
        {compareId ? (
          <PendingLink href={`/v2/product-families/${compareId}?tab=versions&compare=${familyId}`} className="s" style={{ color: 'var(--ac)', alignSelf: 'flex-start' }}>
            {t('openPicked')}
          </PendingLink>
        ) : null}
      </div>
      <ChangeList comparison={comparison} sameFamily={comparison ? laneOf(graph, comparison.from.id) === laneOf(graph, comparison.to.id) : true} loading={loading} error={error} />
    </div>
  )
}
