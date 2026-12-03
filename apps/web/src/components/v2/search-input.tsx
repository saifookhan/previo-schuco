'use client'

import { Search } from './icons'

const INPUT: React.CSSProperties = { flex: 1, border: 0, outline: 0, background: 'none', font: 'inherit', color: 'var(--fg)' }

/** The design's search box over a list: a fixed width, filtering as you type. */
export const SearchInput = ({
  value,
  onChange,
  placeholder,
  label = placeholder,
  width = 360,
  small,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  label?: string
  width?: number
  small?: boolean
}) => (
  <label className={`search${small ? ' sm' : ''}`} style={{ cursor: 'text', width, maxWidth: '100%', flex: 'none' }}>
    <Search size={16} />
    <input type="search" value={value} maxLength={200} placeholder={placeholder} aria-label={label} onChange={(event) => onChange(event.target.value)} style={INPUT} />
  </label>
)
