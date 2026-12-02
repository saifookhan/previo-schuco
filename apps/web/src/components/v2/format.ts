import { useFormatter } from 'next-intl'
import { useCallback } from 'react'

/** "€ 1.234,50" in the reader's locale, as the design writes amounts. Stable across renders (memo dependencies rely on it). */
export const useEuro = () => {
  const format = useFormatter()
  return useCallback((value: string | number) => `€ ${format.number(Number(value), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, [format])
}
