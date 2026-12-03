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
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => Array.from(part)[0]!.toUpperCase())
    .join('')

/** How a user is named in lists: their name, or their email when they have none. */
export const displayName = (user: { name: string | null; email: string }) => user.name?.trim() || user.email

/** The badge tone of each user status. */
export const USER_STATUS_TONE: Record<'active' | 'invited' | 'pending_approval' | 'invite_failed' | 'inactive', string> = {
  active: 'ok',
  invited: 'wa',
  pending_approval: '',
  invite_failed: 'er',
  inactive: 'arc',
}
