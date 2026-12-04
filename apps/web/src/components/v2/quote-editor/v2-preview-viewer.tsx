'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import { External, Minus, Plus, Printer, X } from '../icons'

const ZOOMS = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2]

/**
 * The quote preview in a window over the editor, like a file viewer: the A4 pages scroll on a dark backdrop, with
 * zoom, print and "open in new tab" in a bar above. The pages are the print page itself, shown in a frame, so what
 * is previewed is exactly what prints.
 */
export const V2PreviewViewer = ({ src, title, onClose }: { src: string; title: string; onClose: () => void }) => {
  const t = useTranslations('v2.print')
  const tq = useTranslations('quotePrint')
  const frame = useRef<HTMLIFrameElement>(null)
  const [zoom, setZoom] = useState(1)
  const dialog = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  // The frame's sheets follow the zoom (a CSS variable on the frame's page); also once it has loaded.
  const applyZoom = (value: number) => frame.current?.contentDocument?.documentElement.style.setProperty('--sheet-zoom', String(value))
  useEffect(() => applyZoom(zoom), [zoom])

  // Escape closes it, also while the frame has the focus (key events in a frame don't reach this page); focus
  // moves into the window and goes back to the Preview button on close.
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      before?.focus()
    }
  }, [])

  const print = () => {
    // Focused first: some browsers print the page around the frame otherwise.
    frame.current?.contentWindow?.focus()
    frame.current?.contentWindow?.print()
  }

  const step = (direction: 1 | -1) => {
    const index = ZOOMS.findIndex((value) => value >= zoom)
    setZoom(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, index + direction))] ?? 1)
  }

  return (
    <div ref={dialog} tabIndex={-1} className="v2-sheet-viewer" role="dialog" aria-modal="true" aria-label={title} style={{ outline: 'none' }}>
      <div className="vb">
        <button type="button" className="btn g i" aria-label={tq('close')} onClick={onClose}>
          <X size={18} />
        </button>
        <span className="h3" style={{ color: '#fff' }}>{title}</span>
        <span className="sp" />
        <button type="button" className="btn g i" aria-label={t('zoomOut')} disabled={zoom <= ZOOMS[0]!} onClick={() => step(-1)}>
          <Minus size={16} />
        </button>
        <span className="s num" style={{ width: 44, textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
        <button type="button" className="btn g i" aria-label={t('zoomIn')} disabled={zoom >= ZOOMS[ZOOMS.length - 1]!} onClick={() => step(1)}>
          <Plus size={16} />
        </button>
        <a className="btn g i" href={src} target="_blank" rel="noopener noreferrer" aria-label={t('openInNewTab')} title={t('openInNewTab')}>
          <External size={16} />
        </a>
        <button type="button" className="btn p" onClick={print}>
          <Printer size={16} />
          {tq('print')}
        </button>
      </div>
      <iframe
        ref={frame}
        src={src}
        title={t('title')}
        onLoad={() => {
          applyZoom(zoom)
          frame.current?.contentDocument?.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') closeRef.current()
          })
        }}
      />
    </div>
  )
}
