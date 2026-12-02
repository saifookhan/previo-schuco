import { useEffect, useRef } from 'react'

/** Closes a popover on a click outside the returned ref's element, or on Escape. */
export const useDismiss = <T extends HTMLElement = HTMLDivElement>(open: boolean, close: () => void) => {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (!open) return
    const onEvent = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !ref.current?.contains(event.target as Node)) close()
    }
    document.addEventListener('mousedown', onEvent)
    document.addEventListener('keydown', onEvent)
    return () => {
      document.removeEventListener('mousedown', onEvent)
      document.removeEventListener('keydown', onEvent)
    }
  }, [open, close])
  return ref
}
