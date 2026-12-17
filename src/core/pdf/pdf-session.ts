import type { OpenedPdf, PdfEngine } from './pdf-engine'
import { createPdfjsEngine } from './pdfjs-engine'

/**
 * Open PDFs, keyed by document id.
 *
 * Parsed documents hold workers, fonts and page caches, so they live here
 * rather than in React state; the state only records whether each one is
 * loading, ready or failed.
 */
const engine: PdfEngine = createPdfjsEngine()
const opened = new Map<string, OpenedPdf>()

export function getOpenedPdf(id: string): OpenedPdf | undefined {
  return opened.get(id)
}

export async function openPdf(id: string, bytes: Uint8Array, password?: string): Promise<OpenedPdf> {
  const pdf = await engine.open(bytes, password)
  opened.set(id, pdf)
  return pdf
}

/** Free a document's memory once its tab is closed. */
export async function releasePdf(id: string): Promise<void> {
  const pdf = opened.get(id)
  if (!pdf) return
  opened.delete(id)
  await pdf.destroy()
}
