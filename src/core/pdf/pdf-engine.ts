import type { OutlineItem } from '../documents/types'

/**
 * Boundary between the reader UI and the PDF library.
 *
 * Components and state never import pdf.js: they work with an OpenedPdf.
 * The pdf.js implementation lives in pdfjs-engine.ts and is loaded on demand,
 * so swapping engines (or mocking one in tests) touches nothing else.
 */

/** Page size in PDF points (1/72 inch), with the page's own rotation applied. */
export interface PageSize {
  width: number
  height: number
}

/** Colours to paint the page with instead of its own; used by dark mode. */
export interface PageColors {
  background: string
  foreground: string
}

export interface PageRenderOptions {
  /** CSS pixels per PDF point. Device pixel ratio is handled by the engine. */
  scale: number
  /** Paper colour under transparent areas. Leave unset with `colors`. */
  background?: string
  /**
   * Recolour the finished page by brightness: black becomes `foreground`,
   * white becomes `background` (images included).
   */
  colors?: PageColors
}

export interface RenderJob {
  promise: Promise<void>
  cancel(): void
}

/**
 * A run of text on a page, as the engine extracted it. Runs appear in the
 * same order as the text layer's elements.
 */
export interface TextRun {
  /** Text in reading order for `dir`. */
  text: string
  dir: 'ltr' | 'rtl'
  /** Start of the run's baseline, and its size, in PDF points (y grows upwards). */
  x: number
  y: number
  width: number
  height: number
}

/** Selectable text laid over a rendered page. */
export interface TextLayerJob extends RenderJob {
  /** One element per text run, in the same order as getPageText(). Filled once `promise` resolves. */
  readonly runs: readonly HTMLElement[]
  /** Follow a zoom change without rebuilding the layer. */
  setScale(scale: number): void
  /** Stop building the layer and empty its container. */
  cancel(): void
}

export interface OpenedPdf {
  readonly pageCount: number
  readonly pageSizes: readonly PageSize[]
  /** Table of contents, with destinations resolved to page numbers. */
  readonly outline: OutlineItem[]
  /** Draw a page into the canvas, sizing the canvas for the screen. */
  renderPage(pageNumber: number, canvas: HTMLCanvasElement, options: PageRenderOptions): RenderJob
  /** Build the selectable text layer for a page inside `container`. */
  renderTextLayer(pageNumber: number, container: HTMLElement, scale: number): TextLayerJob
  /** The page's text runs, cached after the first call. */
  getPageText(pageNumber: number): Promise<TextRun[]>
  destroy(): Promise<void>
}

export interface PdfEngine {
  /**
   * Parses a PDF. The engine may take ownership of `bytes` (pdf.js moves
   * them to its worker), so read the file again for another attempt.
   */
  open(bytes: Uint8Array, password?: string): Promise<OpenedPdf>
}

/**
 * Why a PDF didn't open. A protected file fails with `needsPassword` when
 * opened without a password and `wrongPassword` when the one given is wrong.
 */
export type PdfOpenFailure = 'needsPassword' | 'wrongPassword' | 'invalid' | 'unknown'

export class PdfOpenError extends Error {
  readonly reason: PdfOpenFailure

  constructor(reason: PdfOpenFailure, cause?: unknown) {
    super(`Could not open PDF (${reason})`, { cause })
    this.name = 'PdfOpenError'
    this.reason = reason
  }
}

/** True for the errors a cancelled render or text layer rejects with. */
export function isCancellation(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === 'RenderingCancelledException' || error.name === 'AbortException')
  )
}
