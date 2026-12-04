import { useTranslations } from 'next-intl'

import { preferredVariant, type QuoteStatus, type QuoteVariantRef } from '@schuco/contracts'

import { Archive, Check, Pencil, Pause, Send, X } from './icons'

const LOOK: Record<QuoteStatus, { className: string; Icon: typeof Check }> = {
  draft: { className: '', Icon: Pencil },
  invoiced: { className: 'inf', Icon: Send },
  accepted: { className: 'ok', Icon: Check },
  lost: { className: 'er', Icon: X },
  on_hold: { className: 'wa', Icon: Pause },
  archived: { className: 'arc', Icon: Archive },
}

/** A quote or variant status: its own colour and icon, so it reads without colour too. */
export const StatusBadge = ({ status, trailing, style }: { status: QuoteStatus; trailing?: React.ReactNode; style?: React.CSSProperties }) => {
  const t = useTranslations('quotes.statusValue')
  const { className, Icon } = LOOK[status]
  return (
    <span className={`bd ${className}`} style={style}>
      <Icon size={12} strokeWidth={2} />
      {t(status)}
      {trailing}
    </span>
  )
}

/** The variant a quote shows on the list: its preferred one (marked, else the most recent). */
export const shownVariant = (variants: QuoteVariantRef[]): QuoteVariantRef | undefined => preferredVariant(variants) ?? undefined
