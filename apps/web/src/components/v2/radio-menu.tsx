'use client'

import { MenuButton } from './menu-button'

/** A menu button whose items pick one value (sort orders, filters), the picked one marked as in the design. */
export const RadioMenu = <V extends string | null>({
  label,
  className,
  title,
  options,
  value,
  onChange,
  align,
  ariaLabel,
}: {
  label: React.ReactNode
  className: string
  /** The menu's heading. */
  title?: string
  options: { value: V; name: string }[]
  value: V
  onChange: (value: V) => void
  align?: 'left' | 'right'
  ariaLabel?: string
}) => (
  <MenuButton label={label} className={className} align={align} ariaLabel={ariaLabel}>
    {(close) => (
      <div style={{ width: 240 }} aria-label={title}>
        {title ? <div className="mlab">{title}</div> : null}
        {options.map((option) => (
          <button
            key={option.value ?? ''}
            type="button"
            role="menuitemradio"
            aria-checked={value === option.value}
            className={`mi${value === option.value ? ' on' : ''}`}
            style={{ width: '100%', border: 0, background: value === option.value ? undefined : 'none', font: 'inherit', textAlign: 'left', cursor: 'pointer' }}
            onClick={() => {
              close()
              onChange(option.value)
            }}
          >
            {option.name}
          </button>
        ))}
      </div>
    )}
  </MenuButton>
)
