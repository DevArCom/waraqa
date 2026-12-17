import type { MarkColor } from './colors'
import type { PdfPoint, PdfRect } from './geometry'

/*
 * What the reader adds to a PDF. Everything stays in memory until the file
 * is saved, where each kind becomes a standard PDF object (see
 * core/export/pdf-writer.ts): highlights and notes as annotations that any
 * PDF reader shows, signatures as an image drawn into the page.
 */

interface AnnotationBase {
  id: string
  /** 1-based page. */
  page: number
  /** Milliseconds since 1970, as from Date.now(). */
  created: number
  modified: number
}

/** Highlighted text, one rectangle per line, with an optional note. */
export interface Highlight extends AnnotationBase {
  kind: 'highlight'
  color: MarkColor
  rects: PdfRect[]
  /** The highlighted text in reading order, for the list of notes. */
  text: string
  note: string
}

/** A sticky note at a point on the page. `point` is the icon's top-left corner. */
export interface Note extends AnnotationBase {
  kind: 'note'
  color: MarkColor
  point: PdfPoint
  note: string
}

/** A signature image placed on the page. */
export interface Signature extends AnnotationBase {
  kind: 'signature'
  rect: PdfRect
  image: SignatureImage
}

export interface SignatureImage {
  /** A PNG with a transparent background. */
  png: Uint8Array
  /** The PNG as a data: URL, for showing it on screen (nothing to revoke). */
  url: string
  /** Pixel size, for keeping the aspect ratio. */
  width: number
  height: number
}

export type Annotation = Highlight | Note | Signature

let idCount = 0

/** An id unique for this session. */
export function newAnnotationId(): string {
  idCount += 1
  return `a-${Date.now().toString(36)}-${idCount}`
}
