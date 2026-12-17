/*
 * Page geometry for annotations.
 *
 * Annotations are stored in the page's PDF user space (points, y up,
 * unrotated): the space a PDF file itself uses for /Rect and /QuadPoints, so
 * saving needs no conversion. The screen shows a page through its viewport
 * transform, which flips y, applies the page's /Rotate and its crop box.
 * Each page's transform at scale 1 comes from the PDF engine.
 */

/** An affine transform [a, b, c, d, e, f]: x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Matrix = readonly [number, number, number, number, number, number]

/** A point in PDF user space. */
export interface PdfPoint {
  x: number
  y: number
}

/** An axis-aligned rectangle in PDF user space: (x, y) is its lower-left corner. */
export interface PdfRect {
  x: number
  y: number
  width: number
  height: number
}

/** A rectangle on screen, in CSS pixels from the page's top-left corner. */
export interface ViewRect {
  left: number
  top: number
  width: number
  height: number
}

export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]

/** A sticky note's icon is this many points square on the page. */
export const NOTE_ICON_POINTS = 20

/** Side of a note icon on screen at `scale`, kept between 16 and 32 pixels to stay usable. */
export function noteIconSize(scale: number): number {
  return Math.min(32, Math.max(16, Math.round(NOTE_ICON_POINTS * scale)))
}

export function applyMatrix(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]
}

export function invertMatrix(m: Matrix): Matrix {
  const det = m[0] * m[3] - m[1] * m[2]
  return [
    m[3] / det,
    -m[1] / det,
    -m[2] / det,
    m[0] / det,
    (m[2] * m[5] - m[3] * m[4]) / det,
    (m[1] * m[4] - m[0] * m[5]) / det,
  ]
}

/** The transform that applies `first`, then `second`. */
export function multiplyMatrix(first: Matrix, second: Matrix): Matrix {
  return [
    first[0] * second[0] + first[1] * second[2],
    first[0] * second[1] + first[1] * second[3],
    first[2] * second[0] + first[3] * second[2],
    first[2] * second[1] + first[3] * second[3],
    first[4] * second[0] + first[5] * second[2] + second[4],
    first[4] * second[1] + first[5] * second[3] + second[5],
  ]
}

/** Where a PDF point sits on the page, in CSS pixels at `scale` (CSS pixels per point). */
export function pdfPointToView(point: PdfPoint, transform: Matrix, scale: number): { left: number; top: number } {
  const [x, y] = applyMatrix(transform, point.x, point.y)
  return { left: x * scale, top: y * scale }
}

/** The PDF point under a position on the page, given in CSS pixels at `scale`. */
export function viewPointToPdf(left: number, top: number, transform: Matrix, scale: number): PdfPoint {
  const [x, y] = applyMatrix(invertMatrix(transform), left / scale, top / scale)
  return { x, y }
}

/** A PDF rectangle as shown on the page. Rotation by quarter turns keeps it axis-aligned. */
export function pdfRectToView(rect: PdfRect, transform: Matrix, scale: number): ViewRect {
  const [x1, y1] = applyMatrix(transform, rect.x, rect.y)
  const [x2, y2] = applyMatrix(transform, rect.x + rect.width, rect.y + rect.height)
  return {
    left: Math.min(x1, x2) * scale,
    top: Math.min(y1, y2) * scale,
    width: Math.abs(x2 - x1) * scale,
    height: Math.abs(y2 - y1) * scale,
  }
}

/** The PDF rectangle behind a rectangle on the page. */
export function viewRectToPdf(rect: ViewRect, transform: Matrix, scale: number): PdfRect {
  const inverse = invertMatrix(transform)
  const [x1, y1] = applyMatrix(inverse, rect.left / scale, rect.top / scale)
  const [x2, y2] = applyMatrix(inverse, (rect.left + rect.width) / scale, (rect.top + rect.height) / scale)
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), width: Math.abs(x2 - x1), height: Math.abs(y2 - y1) }
}

/** The smallest view rectangle holding all of `rects`. */
export function unionViewRects(rects: readonly ViewRect[]): ViewRect {
  const left = Math.min(...rects.map((r) => r.left))
  const top = Math.min(...rects.map((r) => r.top))
  const right = Math.max(...rects.map((r) => r.left + r.width))
  const bottom = Math.max(...rects.map((r) => r.top + r.height))
  return { left, top, width: right - left, height: bottom - top }
}

/**
 * Turns the boxes of a text selection into one box per line.
 *
 * A selection's client rects come one per text run, and runs of the same
 * line overlap or nearly touch. Boxes that share most of their height and
 * sit within half a line of each other are merged, so a highlight is one
 * clean band per line instead of a stack of slivers.
 */
export function mergeLineRects(rects: readonly ViewRect[]): ViewRect[] {
  const sorted = rects
    .filter((r) => r.width >= 1 && r.height >= 1)
    .toSorted((a, b) => a.top - b.top || a.left - b.left)
  const lines: ViewRect[] = []
  for (const rect of sorted) {
    const line = lines.find((l) => {
      const overlap = Math.min(l.top + l.height, rect.top + rect.height) - Math.max(l.top, rect.top)
      const gap = Math.max(l.left, rect.left) - Math.min(l.left + l.width, rect.left + rect.width)
      return overlap > 0.5 * Math.min(l.height, rect.height) && gap < 0.5 * Math.max(l.height, rect.height)
    })
    if (line) Object.assign(line, unionViewRects([line, rect]))
    else lines.push({ ...rect })
  }
  return lines
}
