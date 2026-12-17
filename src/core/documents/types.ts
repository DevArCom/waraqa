import type { PdfFileHandle } from '../files/file-adapter'

export interface OutlineItem {
  id: string
  title: string
  /** 1-based page the entry points to, or null when its destination can't be resolved. */
  page: number | null
  children?: OutlineItem[]
}

/**
 * Stand-in for a rendered page, used by the sample documents until a PDF
 * engine draws real pages.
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

export type DocumentSource = { kind: 'sample' } | { kind: 'file'; file: PdfFileHandle }

export interface PdfDocument {
  id: string
  name: string
  sizeBytes: number
  /** Page size in PDF points (1/72 inch). */
  pageSize: { width: number; height: number }
  /** Direction of the document's own text, independent of the UI language. */
  dir: 'rtl' | 'ltr'
  outline: OutlineItem[]
  pages: PageContent[]
  /** True while the file's real pages cannot be drawn yet. */
  awaitingRenderer: boolean
  source: DocumentSource
}

/** A4 in PDF points. */
export const A4 = { width: 595, height: 842 } as const
