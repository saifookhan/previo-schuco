'use client'

import { GitCompareArrows } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { FamilyChangeTree, sideLabels } from '@/components/family-change-tree'
import { FamilyVersionGraph } from '@/components/family-version-graph'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { laneOf, useFamilyComparison } from '@/hooks/use-family-comparison'
import type { FamilyVersionsResponse } from '@schuco/contracts'

/**
 * The family's version graph (its versions, the copies made from it, the family it was copied
 * from), and what changed between the version being viewed (the base) and any other one, as a
 * `FamilyChangeTree`.
 */
export const ProductFamilyVersions = ({
  familyId,
  graph,
  initialCompareId,
  today,
}: {
  familyId: string
  graph: Omit<FamilyVersionsResponse, 'steps'>
  /** From the page address (`?compare=`), e.g. the quote builder's "See changes" link. */
  initialCompareId?: string
  today: string
}) => {
  const t = useTranslations('productFamilyVersions')
  const { compareId, setCompareId, comparison, loading, error, steps } = useFamilyComparison(familyId, graph, initialCompareId)

  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex items-center gap-2">
          <GitCompareArrows className="h-4 w-4 text-slate-500" />
          {t('title')}
        </CardTitle>
        <p className="text-sm text-slate-500">{t('subtitle')}</p>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Git graph: every version and copy, the change counts along each edge; pick what to compare with. */}
        <FamilyVersionGraph graph={graph} steps={steps} baseId={familyId} compareId={compareId} today={today} onPick={setCompareId} />

        <FamilyChangeTree comparison={comparison} labels={comparison ? sideLabels(comparison, laneOf(graph, comparison.from.id) === laneOf(graph, comparison.to.id)) : null} loading={loading} error={error} />
      </CardContent>
    </Card>
  )
}
