import { memo, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { SearchMatch } from '../../core/documents/search'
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
  /** Search matches on this page. */
  matches?: readonly SearchMatch[]
  /** Set when the active match is on this page. */
  activeMatchKey?: string
}

/**
 * One page of a real PDF: the rendered bitmap with selectable text on top.
 * Fills the page frame laid out by DocumentViewer, and draws itself only
 * while it is near the visible part of the workspace.
 */
export const PdfPage = memo(function PdfPage({
  documentId,
  pageNumber,
  scale,
  scrollRoot,
  matches,
  activeMatchKey,
}: PdfPageProps) {
  const frameRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const near = useNearViewport(frameRef, scrollRoot)

  usePageCanvas(canvasRef, { documentId, pageNumber, scale, active: near })
  const runs = useTextLayer(textRef, { documentId, pageNumber, scale, active: near })
  useSearchMarks(runs, matches, activeMatchKey)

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

/**
 * Builds the page's text layer once, then follows zoom without rebuilding it.
 * Returns the layer's text runs once they are in place.
 */
function useTextLayer(
  container: RefObject<HTMLElement | null>,
  { documentId, pageNumber, scale, active }: TextLayerOptions,
): readonly HTMLElement[] | null {
  const job = useRef<TextLayerJob | null>(null)
  const latestScale = useRef(scale)
  const [runs, setRuns] = useState<readonly HTMLElement[] | null>(null)

  // Before paint, so the text moves together with the page frame.
  useLayoutEffect(() => {
    latestScale.current = scale
    job.current?.setScale(scale)
  }, [scale])

  useEffect(() => {
    const element = container.current
    const pdf = getOpenedPdf(documentId)
    if (!active || !element || !pdf) return
    let live = true
    const current = pdf.renderTextLayer(pageNumber, element, latestScale.current)
    job.current = current
    current.promise.then(
      () => {
        if (live) setRuns(current.runs)
      },
      (error: unknown) => {
        if (!isCancellation(error)) console.error(`Text of page ${pageNumber} could not be read`, error)
      },
    )
    return () => {
      live = false
      current.cancel()
      job.current = null
      setRuns(null)
    }
  }, [container, documentId, pageNumber, active])

  return runs
}

/**
 * Wraps the matched text of each run in <mark>. The marks sit in the
 * (transparent) text layer, so they tint the page drawn underneath. When the
 * active match first appears on this page it is scrolled to the centre.
 */
function useSearchMarks(
  runs: readonly HTMLElement[] | null,
  matches: readonly SearchMatch[] | undefined,
  activeKey: string | undefined,
) {
  const centredKey = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!runs || !matches?.length) return
    const restore = markMatches(runs, matches, activeKey)
    if (activeKey && activeKey !== centredKey.current) {
      centredKey.current = activeKey
      runs.find((run) => run.querySelector('mark[data-active]'))?.scrollIntoView({ block: 'center' })
    }
    return restore
  }, [runs, matches, activeKey])
}

interface MarkRange {
  start: number
  end: number
  active: boolean
}

/** Applies the marks and returns a function that puts the plain text back. */
function markMatches(
  runs: readonly HTMLElement[],
  matches: readonly SearchMatch[],
  activeKey: string | undefined,
): () => void {
  const byRun = new Map<number, MarkRange[]>()
  for (const match of matches) {
    for (const part of match.parts) {
      const ranges = byRun.get(part.index) ?? []
      ranges.push({ start: part.start, end: part.end, active: match.key === activeKey })
      byRun.set(part.index, ranges)
    }
  }

  const changed: Array<[HTMLElement, string]> = []
  for (const [index, ranges] of byRun) {
    const run = runs[index]
    if (!run) continue
    const text = run.textContent ?? ''
    changed.push([run, text])
    ranges.sort((a, b) => a.start - b.start)

    const fragment = document.createDocumentFragment()
    let cursor = 0
    for (const range of ranges) {
      const start = Math.max(range.start, cursor)
      if (start >= range.end) continue
      if (start > cursor) fragment.append(text.slice(cursor, start))
      const mark = document.createElement('mark')
      mark.textContent = text.slice(start, range.end)
      if (range.active) mark.dataset.active = ''
      fragment.append(mark)
      cursor = range.end
    }
    fragment.append(text.slice(cursor))
    run.replaceChildren(fragment)
  }

  return () => {
    for (const [run, text] of changed) run.textContent = text
  }
}
