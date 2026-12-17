import type { PdfFileHandle } from '../files/file-adapter'
import { A4, type PdfDocument } from './types'

/**
 * Turn a picked file into a document entry.
 *
 * Without a PDF engine the page count, size and outline are unknown, so the
 * document gets a single placeholder page that says so. The renderer stage
 * replaces this with real data read from `file.read()`.
 */
export function documentFromFile(file: PdfFileHandle): PdfDocument {
  return {
    id: file.id,
    name: file.name,
    sizeBytes: file.sizeBytes,
    pageSize: A4,
    dir: 'ltr',
    outline: [],
    pages: [{ blocks: [] }],
    awaitingRenderer: true,
    source: { kind: 'file', file },
  }
}
