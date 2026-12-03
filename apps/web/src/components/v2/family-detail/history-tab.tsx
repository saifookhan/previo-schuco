'use client'

import { useFormatter, useNow, useTranslations } from 'next-intl'
import { useMemo } from 'react'

import { useRecordHistory } from '@/components/record-history'
import type { AuditLogEntry } from '@schuco/contracts'

import { initials } from '../format'


/** The family's History tab, like the design's audit log: one row per change, under the day it was made. */
export const HistoryTab = ({ familyId, itemNames, refreshKey }: { familyId: string; itemNames: Record<string, string>; refreshKey: string }) => {
  const t = useTranslations('v2.family.history')
  const th = useTranslations('recordHistory')
  const tl = useTranslations('loading')
  const format = useFormatter()
  const now = useNow({ updateInterval: 60_000 })
  const { entries, nextCursor, loading, error, load, describe, who } = useRecordHistory({
    endpoint: `/api/product-families/${familyId}/history`,
    itemNames,
    refreshKey,
    enabled: true,
  })

  // Days are told apart by the same formatter (and so the same time zone) that writes the headings and times.
  const dayOf = (date: Date) => format.dateTime(date, { dateStyle: 'long' })
  const today = dayOf(now)
  // Noon of the day before, so a 23- or 25-hour DST day can't make it the wrong day.
  const yesterday = dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12))
  const days = useMemo(() => {
    const groups: { day: string; entries: AuditLogEntry[] }[] = []
    for (const entry of entries) {
      const day = dayOf(new Date(entry.createdAt))
      const last = groups[groups.length - 1]
      if (last?.day === day) last.entries.push(entry)
      else groups.push({ day, entries: [entry] })
    }
    return groups
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dayOf only changes with the locale, which reloads the page.
  }, [entries])
  const dayLabel = (day: string) => (day === today ? t('today') : day === yesterday ? t('yesterday') : day)

  return (
    <div className="col" style={{ gap: 16 }}>
      <span className="s m">{t('hint')}</span>
      {error ? (
        <div className="al er">
          <div className="t">{th('errorLoading')}</div>
        </div>
      ) : null}
      {!error && !loading && entries.length === 0 ? <div className="s m">{th('empty')}</div> : null}
      {loading && entries.length === 0 ? (
        <div className="lst" aria-busy="true">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="lr">
              <span className="sk" style={{ width: 48 }} />
              <span className="sk" style={{ width: 26, height: 26, borderRadius: '50%' }} />
              <span className="sk sp" />
            </div>
          ))}
        </div>
      ) : null}
      {days.map(({ day, entries: dayEntries }) => (
        <section key={day} className="col" style={{ gap: 6 }}>
          <h3 className="xs m" style={{ margin: 0, fontWeight: 500 }}>
            {dayLabel(day)}
          </h3>
          <ol className="lst" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {dayEntries.map((entry) => {
              const author = who(entry)
              // Letters only for a named person; an email, the system or an unknown author gets a plain dot.
              const letters = entry.actorType !== 'system' && entry.actor?.name ? initials(entry.actor.name) : '·'
              return (
                <li key={entry.id} className="lr" style={{ padding: '12px 8px' }}>
                  <time className="s m num" dateTime={entry.createdAt} style={{ width: 56, flex: 'none' }}>
                    {format.dateTime(new Date(entry.createdAt), { hour: '2-digit', minute: '2-digit' })}
                  </time>
                  <span className="av sm g" aria-hidden>
                    {letters}
                  </span>
                  <span className="sp s" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    {author} <span className="m">· {describe(entry)}</span>
                  </span>
                </li>
              )
            })}
          </ol>
        </section>
      ))}
      {nextCursor ? (
        <button type="button" className="btn o sm" style={{ alignSelf: 'center' }} disabled={loading} onClick={() => void load(nextCursor)}>
          {loading ? tl('loading') : th('loadMore')}
        </button>
      ) : null}
    </div>
  )
}
