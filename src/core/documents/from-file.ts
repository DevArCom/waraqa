import type { PdfFileHandle } from '../files/file-adapter'
import type { PdfDocument } from './types'

/**
 * A document entry for a file the user opened. It starts as `loading`;
 * useDocumentLoader reads the file, opens it with the PDF engine and fills in
 * the pages and outline.
 */
export function documentFromFile(file: PdfFileHandle): PdfDocument {
  return {
    id: file.id,
    name: file.name,
    sizeBytes: file.sizeBytes,
    dir: 'ltr',
    outline: [],
    pages: [],
    status: { state: 'loading' },
    source: { kind: 'file', file },
  }
}
