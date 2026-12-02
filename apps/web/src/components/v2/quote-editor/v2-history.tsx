'use client'

import type { QuoteRevision } from '@schuco/contracts'
import { useFormatter, useNow, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { Eye, X } from '../icons'

/** Every save of the open variant, newest first, in the design's side panel; one can be opened read-only. */
export const V2HistoryPanel = ({
  code,
  quoteId,
  versionId,
  revision,
  viewing,
  onView,
  onClose,
}: {
  code: string
  quoteId: string
  versionId: string
  /** The variant's current revision (reloads the list after a save). */
  revision: number
  /** The revision open read-only, if any. */
  viewing: number | null
  onView: (revision: number) => void
  onClose: () => void
}) => {
  const t = useTranslations('v2.editor')
  const tEditor = useTranslations('quoteEditor')
  const format = useFormatter()
  const now = useNow({ updateInterval: 60_000 })
  const [revisions, setRevisions] = useState<QuoteRevision[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)

  useEffect(() => {
    let cancelled = false
    setFailed(false)
    fetch(`/api/sales-quotes/${quoteId}/versions/${versionId}/revisions`)
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status))
        const data = (await response.json()) as { revisions: QuoteRevision[] }
        if (!cancelled) setRevisions(data.revisions)
      })
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [quoteId, versionId, revision])

  const describe = (entry: QuoteRevision) => {
    if (entry.fromVersion !== null) return t('historyCreatedFrom', { code, from: `V${entry.fromVersion}A${entry.fromAlternative ?? 1}` })
    if (entry.changes.length === 0) return t('historySaved', { code })
    const kinds = [...new Set(entry.changes.map((change) => tEditor(`changeKind.${change.kind}`)))]
    return `${t('historySaved', { code })} · ${kinds.slice(0, 3).join(', ')}${kinds.length > 3 ? '…' : ''}`
  }
  const when = (iso: string) => {
    const date = new Date(iso)
    return now.getTime() - date.getTime() < 7 * 86_400_000
      ? format.relativeTime(date, now)
      : format.dateTime(date, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  }
  const target = selected ?? viewing

  return (
    <aside className="chat v2-drawer" aria-label={t('historyTitle', { code })}>
      <div className="ch">
        <span className="ti">{t('historyTitle', { code })}</span>
        <button type="button" className="btn g sm i" aria-label={t('close')} onClick={onClose}>
          <X size={17} />
        </button>
      </div>
      <div className="cb2" style={{ gap: 4, padding: '8px 12px', overflow: 'auto' }}>
        {failed ? <span className="s" style={{ color: 'var(--er)', padding: 12 }}>{t('historyFailed')}</span> : null}
        {!revisions && !failed ? <span className="s m" style={{ padding: 12 }}>{t('loading')}</span> : null}
        {revisions?.map((entry) => {
          const isCurrent = entry.revision === revision
          const isTarget = target === entry.revision
          return (
            <button
              key={entry.revision}
              type="button"
              aria-pressed={isTarget}
              className="row"
              onClick={() => setSelected(entry.revision)}
              onDoubleClick={() => !isCurrent && onView(entry.revision)}
              style={{
                alignItems: 'flex-start',
                gap: 12,
                padding: '10px 12px',
                borderRadius: 12,
                border: 0,
                textAlign: 'left',
                font: 'inherit',
                color: 'inherit',
                cursor: 'pointer',
                background: isTarget ? 'var(--bg)' : 'none',
                boxShadow: isTarget ? 'var(--sh1)' : 'none',
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: '50%', marginTop: 7, flex: 'none', background: isCurrent ? 'var(--ac)' : 'var(--silver)' }} />
              <span className="col sp" style={{ minWidth: 0 }}>
                <span className="s">{describe(entry)}</span>
                <span className="xs m">
                  {entry.savedBy?.name ?? tEditor('unknownUser')} · {when(entry.savedAt)}
                </span>
              </span>
              {isCurrent ? (
                <span className="bd ac" style={{ height: 20, fontSize: 11 }}>
                  {t('current')}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
      <div style={{ padding: '0 12px' }}>
        <button type="button" className="btn p" style={{ width: '100%' }} disabled={target === null || target === revision} onClick={() => target !== null && onView(target)}>
          <Eye size={16} />
          {t('viewRevision')}
        </button>
      </div>
    </aside>
  )
}
