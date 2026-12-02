'use client'

import { useState } from 'react'

import { useDismiss } from './use-dismiss'

/** A button with a menu under it, closed by a click outside or Escape. */
export const MenuButton = ({
  label,
  className,
  children,
  align = 'left',
  ariaLabel,
}: {
  label: React.ReactNode
  className: string
  /** For a button that shows only an icon. */
  ariaLabel?: string
  children: (close: () => void) => React.ReactNode
  align?: 'left' | 'right'
}) => {
  const [open, setOpen] = useState(false)
  const ref = useDismiss(open, () => setOpen(false))
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className={className} aria-label={ariaLabel} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {label}
      </button>
      {open ? (
        <div className="menu" role="menu" style={{ position: 'absolute', top: 'calc(100% + 6px)', [align]: 0, zIndex: 5, maxHeight: 360, overflow: 'auto' }}>
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  )
}
