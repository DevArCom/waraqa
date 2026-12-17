import { useEffect, type RefObject } from 'react'
import { isCancellation } from '../../core/pdf/pdf-engine'
import { getOpenedPdf } from '../../core/pdf/pdf-session'
import { pageColorsFor } from '../../theme/page-colors'
import { useTheme } from '../../theme/theme-context'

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
 * is finished, so zooming or switching theme never flashes a blank page: the
 * previous bitmap stays (stretched to the new size) until the sharp one is
 * ready.
 */
export function usePageCanvas(
  host: RefObject<HTMLElement | null>,
  { documentId, pageNumber, scale, active }: PageCanvasOptions,
) {
  const { theme } = useTheme()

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
    canvas.className = 'absolute inset-0 size-full'
    const job = pdf.renderPage(pageNumber, canvas, { scale, ...pageColorsFor(theme) })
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
  }, [host, documentId, pageNumber, scale, theme, active])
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
