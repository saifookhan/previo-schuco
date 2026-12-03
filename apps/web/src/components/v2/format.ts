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
