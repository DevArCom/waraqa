import type { PdfFileHandle } from '../files/file-adapter'
import type { Matrix } from '../edits/geometry'
import type { PdfOpenFailure } from '../pdf/pdf-engine'

export interface OutlineItem {
  id: string
  title: string
  /** 1-based page the entry points to, or null when its destination can't be resolved. */
  page: number | null
  children?: OutlineItem[]
}

/**
 * Text drawn in place of a rendered page. Only the sample documents use it,
 * to preview the shell without any PDF file.
 */
export type PageBlock =
  | { kind: 'title'; text: string }
  | { kind: 'lead'; text: string }
  | { kind: 'heading'; text: string }
  | { kind: 'subheading'; text: string }
  | { kind: 'paragraph'; text: string }

export interface PageContent {
  blocks: PageBlock[]
}

export interface PageInfo {
  /** Page size in PDF points (1/72 inch), with the page's rotation applied. */
  width: number
  height: number
  /** Real PDFs only: from PDF user space to the page's view at scale 1 (see PageSize). */
  transform?: Matrix
  /** Sample documents only. Real PDF pages are drawn by the PDF engine. */
  content?: PageContent
}

export type DocumentStatus =
  | { state: 'loading' }
  /** Password-protected: waiting for a password, or checking the one given. */
  | { state: 'locked'; checking: boolean; wrongPassword: boolean }
  | { state: 'ready' }
  | { state: 'failed'; reason: DocumentFailure }

/** Failures that end in an error message; password failures lock the file instead. */
export type DocumentFailure = Exclude<PdfOpenFailure, 'needsPassword' | 'wrongPassword'>

export type DocumentSource = { kind: 'sample' } | { kind: 'file'; file: PdfFileHandle }

export interface PdfDocument {
  id: string
  name: string
  sizeBytes: number
  /** Direction of the sample text. Real PDFs are laid out by their own coordinates. */
  dir: 'rtl' | 'ltr'
  outline: OutlineItem[]
  /** Empty until the document is ready. */
  pages: PageInfo[]
  status: DocumentStatus
  source: DocumentSource
  /**
   * Bumped when the document's PDF is swapped for new bytes (pages deleted),
   * so views drawn from the old one are made again.
   */
  revision?: number
}

/** A4 in PDF points. */
export const A4 = { width: 595, height: 842 } as const

/** CSS pixels per PDF point at 100% zoom (96 dpi screen / 72 points per inch). */
export const PX_PER_POINT = 96 / 72
