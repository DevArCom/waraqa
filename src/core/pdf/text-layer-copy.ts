import { readingText, type RunSelection } from '../text/lines'
import type { TextRun } from './pdf-engine'

/*
 * Copying text from PDF pages in reading order.
 *
 * The browser copies a selection in the order of the text layer's elements,
 * which is the PDF's storage order. For Arabic that is often the order the
 * glyphs sit on the page, so copied words would come out reversed. Instead,
 * each selected line is rebuilt by position and put back into reading order
 * (see text/lines.ts). One listener serves every page, so a selection that
 * runs across pages is copied whole.
 */

interface LayerText {
  runs: readonly TextRun[]
  /** The layer's element for each run, in the same order. */
  elements: readonly HTMLElement[]
  /** Final clean-up of the copied text (Unicode normalisation). */
  normalize: (text: string) => string
}

const layers = new Map<HTMLElement, LayerText>()
let listening = false

/** Makes a text layer's selection copy in reading order. Returns the undo. */
export function registerTextLayer(container: HTMLElement, text: LayerText): () => void {
  layers.set(container, text)
  if (!listening) {
    document.addEventListener('copy', copySelection)
    listening = true
  }
  return () => {
    layers.delete(container)
  }
}

/**
 * The selected text of one text layer, in reading order and normalised as
 * copying does it. Empty when the selection doesn't touch the layer.
 */
export function selectedReadingText(layer: HTMLElement, selection: Selection): string {
  const text = layers.get(layer)
  if (!text || selection.isCollapsed) return ''
  const ranges = Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i))
  const page = readingText(
    text.runs,
    text.elements.map((element) => selectedPart(element, ranges)),
  )
  return page ? text.normalize(page) : ''
}

function copySelection(event: ClipboardEvent) {
  const selection = document.getSelection()
  if (!selection || selection.isCollapsed || !event.clipboardData) return
  const touched = [...layers.keys()]
    .filter((layer) => selection.containsNode(layer, true))
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
  if (touched.length === 0) return

  const ranges = Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i))
  let normalize = (text: string) => text
  const pages: string[] = []
  for (const layer of touched) {
    const text = layers.get(layer)
    if (!text) continue
    normalize = text.normalize
    const page = readingText(
      text.runs,
      text.elements.map((element) => selectedPart(element, ranges)),
    )
    if (page) pages.push(page)
  }

  event.clipboardData.setData('text/plain', normalize(pages.join('\n')))
  event.preventDefault()
}

/** The part of an element's text inside the selection, as [start, end) offsets. */
function selectedPart(element: HTMLElement, ranges: readonly Range[]): RunSelection {
  for (const range of ranges) {
    if (!range.intersectsNode(element)) continue
    const start = element.contains(range.startContainer)
      ? textOffset(element, range.startContainer, range.startOffset)
      : 0
    const end = element.contains(range.endContainer)
      ? textOffset(element, range.endContainer, range.endOffset)
      : (element.textContent?.length ?? 0)
    if (end > start) return [start, end]
  }
  return null
}

/** Characters of `element`'s text before the boundary point (container, offset). */
function textOffset(element: Node, container: Node, offset: number): number {
  const before = document.createRange()
  before.selectNodeContents(element)
  before.setEnd(container, offset)
  return before.toString().length
}
