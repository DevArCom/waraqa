import type { OpenedPdf, PdfEngine } from './pdf-engine'
import { createPdfjsEngine } from './pdfjs-engine'

/**
 * Open PDFs, keyed by document id.
 *
 * Parsed documents hold workers, fonts and page caches, so they live here
 * rather than in React state; the state only records whether each one is
 * loading, ready or failed.
 *
 * Passwords live here too, in memory only and only while the document is
 * open: the one its current bytes open with (needed to read them again for
 * writing), and the one saved copies are protected with.
 */
const engine: PdfEngine = createPdfjsEngine()
const opened = new Map<string, OpenedPdf>()

export interface PdfPasswords {
  /** Opens the document's current bytes. Absent when they aren't encrypted. */
  open?: string
  /** Protects saved copies. A file opened with a password keeps it. */
  protect?: string
}

const passwords = new Map<string, PdfPasswords>()

export function getOpenedPdf(id: string): OpenedPdf | undefined {
  return opened.get(id)
}

export function getPdfPasswords(id: string): PdfPasswords {
  return passwords.get(id) ?? {}
}

/** The password saved copies get. Set before opening a document made in the app. */
export function setSavePassword(id: string, password: string | undefined) {
  passwords.set(id, { ...passwords.get(id), protect: password })
}

export async function openPdf(id: string, bytes: Uint8Array, password?: string): Promise<OpenedPdf> {
  const pdf = await engine.open(bytes, password)
  opened.set(id, pdf)
  const protect = passwords.get(id)?.protect ?? password
  passwords.set(id, { open: password, protect })
  return pdf
}

/**
 * Swaps a document's PDF for new, unencrypted bytes (after pages were
 * deleted). The old one is freed once the new one is open; saved copies keep
 * the password they had.
 */
export async function replacePdf(id: string, bytes: Uint8Array): Promise<OpenedPdf> {
  const pdf = await engine.open(bytes)
  const previous = opened.get(id)
  opened.set(id, pdf)
  passwords.set(id, { protect: passwords.get(id)?.protect })
  await previous?.destroy()
  return pdf
}

/** Free a document's memory once its tab is closed. */
export async function releasePdf(id: string): Promise<void> {
  passwords.delete(id)
  const pdf = opened.get(id)
  if (!pdf) return
  opened.delete(id)
  await pdf.destroy()
}
