import { useFormatter } from 'next-intl'
import { useCallback } from 'react'

/**
 * "€ 1.234,50" in the reader's locale, as the design writes amounts; `decimals` 0 for the dashboard's rounded
 * figures. Stable across renders (memo dependencies rely on it).
 */
export const useEuro = (decimals = 2) => {
  const format = useFormatter()
  return useCallback(
    (value: string | number) => `€ ${format.number(Number(value), { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`,
    [format, decimals],
  )
}

/** "PS" for Paolo Suppli: the design's avatar letters. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    // Letters, not punctuation: "Schüco / PREVIO" is "SP" and "«Alu» Srl" is "AS".
    .map((part) => part.replace(/^[^\p{L}\p{N}]+/u, ''))
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0]!.toUpperCase())
    .join('') || Array.from(name.trim())[0] || ''

/** How a user is named in lists: their name, or their email when they have none. */
export const displayName = (user: { name: string | null; email: string }) => user.name?.trim() || user.email

/** Every user status, in the order filters list them. */
export const USER_STATUSES = ['active', 'invited', 'pending_approval', 'invite_failed', 'inactive'] as const

/** The badge tone of each user status. */
export const USER_STATUS_TONE: Record<(typeof USER_STATUSES)[number], string> = {
  active: 'ok',
  invited: 'wa',
  pending_approval: '',
  invite_failed: 'er',
  inactive: 'arc',
}
