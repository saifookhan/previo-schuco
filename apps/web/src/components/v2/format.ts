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
