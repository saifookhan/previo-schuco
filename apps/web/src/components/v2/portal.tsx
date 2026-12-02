'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

/** Renders a dialog at the v2 root, so it can be opened from inside a table and still gets the scoped styles. */
export const V2Portal = ({ children }: { children: React.ReactNode }) => {
  const [root, setRoot] = useState<Element | null>(null)
  useEffect(() => setRoot(document.querySelector('.v2')), [])
  return root ? createPortal(children, root) : null
}
