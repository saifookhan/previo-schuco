import { useTranslations } from 'next-intl'

import type { PriceValidityStatus } from '@schuco/contracts'

/** Days a family's prices have left before the badge turns amber. */
const EXPIRY_WARNING_DAYS = 14

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)

/** `YYYY-MM-DD` as the design writes dates (31/12/2026), with no time zone to shift it. */
export const dayText = (ymd: string) => ymd.split('-').reverse().join('/')

/**
 * A family's price validity as the design shows it: green, amber when it ends within two weeks, red once it has.
 * `unpublished` is red on a quote (its lines can't be repriced) and grey on the families list.
 */
export const ValidityBadge = ({
  status,
  priceValidTo,
  today,
  unpublishedTone = 'er',
}: {
  status: PriceValidityStatus | 'unpublished'
  priceValidTo: string | null
  /** `priceValidityToday()`, from the server when the badge is server-rendered. */
  today: string
  unpublishedTone?: 'er' | 'plain'
}) => {
  const t = useTranslations('v2.validity')
  const badge = (tone: string, text: string) => (
    <span className={`bd ${tone}`}>
      <i />
      {text}
    </span>
  )
  if (status === 'unpublished') return badge(unpublishedTone === 'er' ? 'er' : '', t('unpublished'))
  if (status === 'upcoming') return badge('wa', t('upcoming'))
  if (status === 'expired') return badge('er', t('expired', { date: priceValidTo ? dayText(priceValidTo) : '' }))
  if (!priceValidTo) return badge('ok', t('open'))
  const left = daysBetween(today, priceValidTo)
  return left <= EXPIRY_WARNING_DAYS ? badge('wa', t('expiresIn', { days: left })) : badge('ok', t('until', { date: dayText(priceValidTo) }))
}
