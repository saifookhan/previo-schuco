import { useFormatter } from 'next-intl'

/** "€ 1.234,50" in the reader's locale, as the design writes amounts. */
export const useEuro = () => {
  const format = useFormatter()
  return (value: string | number) => `€ ${format.number(Number(value), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
