'use client'

import { useId } from 'react'

/** The design's switch with its label and a hint under it. */
export const ToggleRow = ({ on, label, hint, onChange }: { on: boolean; label: string; hint: string; onChange: (on: boolean) => void }) => {
  const id = useId()
  return (
    <div className="row" style={{ gap: 10 }}>
      <button type="button" className={`tg${on ? ' on' : ''}`} role="switch" aria-checked={on} aria-labelledby={id} onClick={() => onChange(!on)} />
      <span className="col">
        <span id={id} className="s">
          {label}
        </span>
        <span className="xs m">{hint}</span>
      </span>
    </div>
  )
}
