import { useEffect, useEffectEvent, type RefObject } from 'react'
import type { PdfDocument } from '../../core/documents/types'
import type { MarkColor } from '../../core/edits/colors'
import { noteIconSize, pdfRectToView, viewPointToPdf } from '../../core/edits/geometry'
import { selectionToPdfRects } from '../../core/edits/selection'
import { newAnnotationId, type Annotation, type Highlight, type Note } from '../../core/edits/types'
import { selectedReadingText } from '../../core/pdf/text-layer-copy'
import type { ReadingTool } from '../../state/viewer-state'

/** Further than this between press and release, in pixels, is a drag rather than a click. */
const CLICK_SLOP = 4

interface AnnotationPointerOptions {
  /** Off for documents that can't take annotations (the samples). */
  enabled: boolean
  document: PdfDocument
  /** CSS pixels per PDF point. */
  scale: number
  tool: ReadingTool
  color: MarkColor
  annotations: readonly Annotation[]
  /** Whether a note editor is open: a click then only closes it. */
  editing: boolean
  onCreate: (annotations: Annotation[]) => void
  onOpen: (annotation: Highlight | Note, isNew: boolean) => void
}

/**
 * The reading tools on the pages inside `root`:
 *
 * - With the highlight tool, selecting text highlights it, page by page.
 * - With the note tool, a click on a page drops a sticky note there.
 * - With any tool, a click on a highlight opens its note.
 */
export function useAnnotationPointer(root: RefObject<HTMLElement | null>, options: AnnotationPointerOptions) {
  const { enabled } = options

  const onPointerUp = useEffectEvent((event: PointerEvent, start: { x: number; y: number; editing: boolean }) => {
    const { document: pdf, scale, tool, color, annotations, onCreate, onOpen } = options
    const container = root.current
    if (!container) return

    const selection = document.getSelection()
    if (tool === 'highlight' && selection && !selection.isCollapsed) {
      const highlights = highlightSelection(container, selection, pdf, scale, color)
      if (highlights.length > 0) {
        selection.removeAllRanges()
        onCreate(highlights)
      }
      return
    }

    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_SLOP) return
    const target = event.target as Element
    if (target.closest('[data-annotation-control]')) return
    const page = target.closest<HTMLElement>('[data-page]')
    if (!page || !container.contains(page)) return
    const pageNumber = Number(page.dataset.page)
    const transform = pdf.pages[pageNumber - 1]?.transform
    if (!transform) return

    const frame = page.getBoundingClientRect()
    const x = event.clientX - frame.left
    const y = event.clientY - frame.top

    // The topmost highlight under the pointer, if any.
    const hit = annotations.findLast(
      (a): a is Highlight =>
        a.kind === 'highlight' &&
        a.page === pageNumber &&
        a.rects.some((rect) => {
          const box = pdfRectToView(rect, transform, scale)
          return x >= box.left && x <= box.left + box.width && y >= box.top && y <= box.top + box.height
        }),
    )
    if (hit) {
      onOpen(hit, false)
      return
    }

    if (tool === 'note' && !start.editing) {
      const size = noteIconSize(scale)
      const now = Date.now()
      const note: Note = {
        kind: 'note',
        id: newAnnotationId(),
        page: pageNumber,
        color,
        // The icon is centred on the click; `point` is its top-left corner.
        point: viewPointToPdf(x - size / 2, y - size / 2, transform, scale),
        note: '',
        created: now,
        modified: now,
      }
      onCreate([note])
      onOpen(note, true)
    }
  })

  const isEditing = useEffectEvent(() => options.editing)

  useEffect(() => {
    const container = root.current
    if (!container || !enabled) return
    let start: { x: number; y: number; editing: boolean } | null = null
    const down = (event: PointerEvent) => {
      start = event.button === 0 ? { x: event.clientX, y: event.clientY, editing: isEditing() } : null
    }
    // On the window: a selection may be let go outside the pages.
    const up = (event: PointerEvent) => {
      if (start) onPointerUp(event, start)
      start = null
    }
    container.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    return () => {
      container.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
    }
  }, [root, enabled])
}

/** One highlight for each page the selection covers. */
function highlightSelection(
  container: HTMLElement,
  selection: Selection,
  pdf: PdfDocument,
  scale: number,
  color: MarkColor,
): Highlight[] {
  const highlights: Highlight[] = []
  const now = Date.now()
  for (const page of container.querySelectorAll<HTMLElement>('[data-page]')) {
    const layer = page.querySelector<HTMLElement>('.textLayer')
    if (!layer || !selection.containsNode(layer, true)) continue
    const pageNumber = Number(page.dataset.page)
    const transform = pdf.pages[pageNumber - 1]?.transform
    if (!transform) continue
    const rects = selectionToPdfRects(selection, layer, page, transform, scale)
    if (rects.length === 0) continue
    highlights.push({
      kind: 'highlight',
      id: newAnnotationId(),
      page: pageNumber,
      color,
      rects,
      text: selectedReadingText(layer, selection),
      note: '',
      created: now,
      modified: now,
    })
  }
  return highlights
}
