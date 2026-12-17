import { markRgb } from './colors'
import {
  invertMatrix,
  multiplyMatrix,
  NOTE_ICON_POINTS,
  pdfPointToView,
  pdfRectToView,
  viewRectToPdf,
  type Matrix,
  type PdfRect,
} from './geometry'
import type { Annotation } from './types'

/*
 * Annotations as they go into the saved PDF, worked out from what the
 * reader sees: everything here is in PDF user space, the page's own
 * coordinates, whatever its rotation. pdf-writer.ts writes these without
 * needing the pages' view transforms.
 */

type Rgb = [number, number, number]

interface ExportBase {
  /** 1-based page. */
  page: number
  id: string
  created: Date
  modified: Date
}

export interface ExportHighlight extends ExportBase {
  kind: 'highlight'
  rects: PdfRect[]
  color: Rgb
  note: string
}

export interface ExportNote extends ExportBase {
  kind: 'note'
  rect: PdfRect
  color: Rgb
  note: string
  /** Maps the icon drawn upright (y up, NOTE_ICON_POINTS square) to the page's orientation. */
  upright: Matrix
}

export interface ExportSignature extends ExportBase {
  kind: 'signature'
  png: Uint8Array
  /** Maps the image's unit square to where it sits on the page, upright as placed. */
  placement: Matrix
}

export type ExportItem = ExportHighlight | ExportNote | ExportSignature

/**
 * What to write for each annotation. `transforms[page - 1]` is that page's
 * view transform at scale 1; annotations on a page without one are left out.
 */
export function exportItems(annotations: readonly Annotation[], transforms: ReadonlyArray<Matrix | undefined>): ExportItem[] {
  return annotations.flatMap((annotation): ExportItem[] => {
    const transform = transforms[annotation.page - 1]
    if (!transform) return []
    const base = {
      page: annotation.page,
      id: annotation.id,
      created: new Date(annotation.created),
      modified: new Date(annotation.modified),
    }
    const toPage = invertMatrix(transform)

    switch (annotation.kind) {
      case 'highlight':
        return [{ ...base, kind: 'highlight', rects: annotation.rects, color: markRgb(annotation.color), note: annotation.note }]

      case 'note': {
        const { left, top } = pdfPointToView(annotation.point, transform, 1)
        const rect = viewRectToPdf({ left, top, width: NOTE_ICON_POINTS, height: NOTE_ICON_POINTS }, transform, 1)
        // The icon is drawn y-up; flipping y gives the view's orientation, and
        // the inverse view transform turns that into the page's.
        const [a, b, c, d] = multiplyMatrix([1, 0, 0, -1, 0, 0], toPage)
        return [{ ...base, kind: 'note', rect, color: markRgb(annotation.color), note: annotation.note, upright: [a, b, c, d, 0, 0] }]
      }

      case 'signature': {
        const view = pdfRectToView(annotation.rect, transform, 1)
        // The image's unit square, y up, onto its box as seen on screen (y down)…
        const onScreen: Matrix = [view.width, 0, 0, -view.height, view.left, view.top + view.height]
        // …then from the screen back to the page.
        return [{ ...base, kind: 'signature', png: annotation.image.png, placement: multiplyMatrix(onScreen, toPage) }]
      }
    }
  })
}
