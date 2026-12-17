import { mergeLineRects, viewRectToPdf, type Matrix, type PdfRect, type ViewRect } from './geometry'

/*
 * Turning a text selection on a PDF page into highlight rectangles.
 *
 * Only the selected text itself is measured: a range's own client rects
 * also include whole elements it spans, such as the text layer's
 * end-of-content block, which covers the page while a selection is dragged.
 */

/** Screen boxes of the selected text inside `layer`, one per run of text. */
function selectedTextBoxes(layer: HTMLElement, range: Range): DOMRect[] {
  const boxes: DOMRect[] = []
  const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!range.intersectsNode(node)) continue
    const text = node as Text
    const start = text === range.startContainer ? range.startOffset : 0
    const end = text === range.endContainer ? range.endOffset : text.length
    if (end <= start || !text.data.slice(start, end).trim()) continue
    const part = document.createRange()
    part.setStart(text, start)
    part.setEnd(text, end)
    boxes.push(...part.getClientRects())
  }
  return boxes
}

/**
 * The selected text of one page as PDF rectangles, one per line.
 *
 * `page` is the page's frame on screen, `transform` its view transform at
 * scale 1 and `scale` the CSS pixels per point it is shown at.
 */
export function selectionToPdfRects(
  selection: Selection,
  layer: HTMLElement,
  page: HTMLElement,
  transform: Matrix,
  scale: number,
): PdfRect[] {
  const frame = page.getBoundingClientRect()
  const boxes: ViewRect[] = []
  for (let i = 0; i < selection.rangeCount; i++) {
    for (const box of selectedTextBoxes(layer, selection.getRangeAt(i))) {
      // Clip to the page: a box can run past it where a line of text does.
      const left = Math.max(box.left, frame.left)
      const top = Math.max(box.top, frame.top)
      const right = Math.min(box.right, frame.right)
      const bottom = Math.min(box.bottom, frame.bottom)
      if (right - left < 1 || bottom - top < 1) continue
      boxes.push({ left: left - frame.left, top: top - frame.top, width: right - left, height: bottom - top })
    }
  }
  return mergeLineRects(boxes).map((box) => viewRectToPdf(box, transform, scale))
}
