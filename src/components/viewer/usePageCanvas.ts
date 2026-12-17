import { useEffect, type RefObject } from 'react'
import { isCancellation } from '../../core/pdf/pdf-engine'
import { getOpenedPdf } from '../../core/pdf/pdf-session'
import { PAGE_PAPER } from '../../theme/page-colors'

interface PageCanvasOptions {
  documentId: string
  pageNumber: number
  /** CSS pixels per PDF point. */
  scale: number
  /** Draw while true; free the bitmap when false. */
  active: boolean
}

/**
 * Draws a PDF page into a canvas inside `host`.
 *
 * Each render goes into a new canvas that replaces the old one only when it
 * is finished, so zooming never flashes a blank page: the previous bitmap
 * stays (stretched to the new size) until the sharp one is ready.
 *
 * Pages are always drawn in their own colours; dark mode recolours the
 * canvas with a CSS filter (see theme/page-colors.ts), so switching theme
 * doesn't draw anything again.
 */
export function usePageCanvas(
  host: RefObject<HTMLElement | null>,
  { documentId, pageNumber, scale, active }: PageCanvasOptions,
) {
  useEffect(() => {
    const element = host.current
    if (!element) return
    if (!active) {
      releaseCanvases(element)
      return
    }
    const pdf = getOpenedPdf(documentId)
    if (!pdf) return

    let live = true
    const canvas = document.createElement('canvas')
    canvas.className = 'pdf-canvas absolute inset-0 size-full'
    const job = pdf.renderPage(pageNumber, canvas, { scale, background: PAGE_PAPER })
    job.promise.then(
      () => {
        if (!live) return freeCanvas(canvas)
        releaseCanvases(element)
        element.append(canvas)
      },
      (error: unknown) => {
        freeCanvas(canvas)
        if (!isCancellation(error)) console.error(`Page ${pageNumber} could not be drawn`, error)
      },
    )
    return () => {
      live = false
      job.cancel()
    }
  }, [host, documentId, pageNumber, scale, active])
}

function freeCanvas(canvas: HTMLCanvasElement) {
  // Shrinking the canvas releases its bitmap right away instead of at GC.
  canvas.width = 0
  canvas.height = 0
}

function releaseCanvases(element: HTMLElement) {
  for (const canvas of element.querySelectorAll('canvas')) freeCanvas(canvas)
  element.replaceChildren()
}
