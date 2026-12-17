import { memo, useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { isCancellation, type TextLayerJob } from '../../core/pdf/pdf-engine'
import { getOpenedPdf } from '../../core/pdf/pdf-session'
import { useNearViewport } from '../../lib/useNearViewport'
import { usePageCanvas } from './usePageCanvas'

interface PdfPageProps {
  documentId: string
  pageNumber: number
  /** CSS pixels per PDF point. */
  scale: number
  /** The scrolling workspace, used to tell when the page is about to be seen. */
  scrollRoot: RefObject<HTMLElement | null>
}

/**
 * One page of a real PDF: the rendered bitmap with selectable text on top.
 * Fills the page frame laid out by DocumentViewer, and draws itself only
 * while it is near the visible part of the workspace.
 */
export const PdfPage = memo(function PdfPage({ documentId, pageNumber, scale, scrollRoot }: PdfPageProps) {
  const frameRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const near = useNearViewport(frameRef, scrollRoot)

  usePageCanvas(canvasRef, { documentId, pageNumber, scale, active: near })
  useTextLayer(textRef, { documentId, pageNumber, scale, active: near })

  return (
    <div ref={frameRef} className="absolute inset-0">
      <div ref={canvasRef} className="absolute inset-0" />
      <div ref={textRef} className="textLayer" />
    </div>
  )
})

interface TextLayerOptions {
  documentId: string
  pageNumber: number
  scale: number
  active: boolean
}

/** Builds the page's text layer once, then follows zoom without rebuilding it. */
function useTextLayer(
  container: RefObject<HTMLElement | null>,
  { documentId, pageNumber, scale, active }: TextLayerOptions,
) {
  const job = useRef<TextLayerJob | null>(null)
  const latestScale = useRef(scale)

  // Before paint, so the text moves together with the page frame.
  useLayoutEffect(() => {
    latestScale.current = scale
    job.current?.setScale(scale)
  }, [scale])

  useEffect(() => {
    const element = container.current
    const pdf = getOpenedPdf(documentId)
    if (!active || !element || !pdf) return
    const current = pdf.renderTextLayer(pageNumber, element, latestScale.current)
    job.current = current
    current.promise.catch((error: unknown) => {
      if (!isCancellation(error)) console.error(`Text of page ${pageNumber} could not be read`, error)
    })
    return () => {
      current.cancel()
      job.current = null
    }
  }, [container, documentId, pageNumber, active])
}
