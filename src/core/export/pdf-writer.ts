import { EncryptedPDFError, PDFArray, PDFDict, PDFDocument, PDFName, PDFRef, PDFStream, type PDFObject } from '@cantoo/pdf-lib'
import { PdfSourceError, type PdfSource } from './pdf-writer-errors'

export { PdfSourceError, type PdfSource }

/*
 * Writing PDFs, with @cantoo/pdf-lib (a maintained fork of pdf-lib).
 *
 * This is the only module that imports it. The app loads it with import()
 * the first time pages are merged, extracted or deleted, or a file is
 * saved, so it never weighs on the first load (CI checks the entry chunk).
 */

/** Opens a PDF for writing. The document's own metadata is left as it is. */
export async function loadPdf(source: PdfSource, index = 0): Promise<PDFDocument> {
  const options = { updateMetadata: false }
  // Pages are read lazily; reading them here tells a damaged file at once.
  const checked = (document: PDFDocument) => (document.getPageCount(), document)
  try {
    if (source.password !== undefined) {
      return checked(await PDFDocument.load(source.bytes, { ...options, password: source.password }))
    }
    try {
      return checked(await PDFDocument.load(source.bytes, options))
    } catch (error) {
      if (!(error instanceof EncryptedPDFError)) throw error
    }
  } catch {
    throw new PdfSourceError(index, 'invalid')
  }
  // Encrypted with an empty password, which readers open without asking;
  // anything else needs the password the reader knows.
  try {
    return checked(await PDFDocument.load(source.bytes, { ...options, password: '' }))
  } catch {
    throw new PdfSourceError(index, 'needsPassword')
  }
}

export interface MergedPdf {
  bytes: Uint8Array
  /** How many pages each source gave, in order. */
  pageCounts: number[]
}

/** All pages of `sources`, one after another, as a new document. */
export async function mergePdfs(sources: readonly PdfSource[]): Promise<MergedPdf> {
  const merged = await PDFDocument.create({ updateMetadata: false })
  const pageCounts: number[] = []
  for (const [index, source] of sources.entries()) {
    const document = await loadPdf(source, index)
    const pages = await merged.copyPages(document, document.getPageIndices())
    for (const page of pages) merged.addPage(page)
    pageCounts.push(pages.length)
  }
  const now = new Date()
  merged.setProducer('Waraqa')
  merged.setCreator('Waraqa')
  merged.setCreationDate(now)
  merged.setModificationDate(now)
  return { bytes: await finish(merged), pageCounts }
}

/** The document with only `pages` (1-based) left, in their original order. */
export async function keepPages(source: PdfSource, pages: readonly number[]): Promise<Uint8Array> {
  const document = await loadPdf(source)
  const keep = new Set(pages)
  for (let index = document.getPageCount() - 1; index >= 0; index--) {
    if (!keep.has(index + 1)) document.removePage(index)
  }
  document.setModificationDate(new Date())
  return finish(document)
}

async function finish(document: PDFDocument): Promise<Uint8Array> {
  dropUnreachable(document)
  return document.save({ addDefaultPage: false, updateFieldAppearances: false })
}

/**
 * Removes every object the document no longer uses before it is written.
 *
 * pdf-lib only unlinks a removed page from the page tree; its content would
 * still be written to the file. So, starting from the catalog and the
 * document info, every object still in use is marked, never following into
 * a page that is no longer in the page tree (a link or bookmark may point to
 * one; it then points nowhere, which PDF readers treat as no destination).
 * Whatever isn't marked is dropped: removed pages, their content and
 * resources, and pages pulled in by links when copying.
 */
function dropUnreachable(document: PDFDocument) {
  const { context } = document
  const TYPE = PDFName.of('Type')
  const PAGE = PDFName.of('Page')
  const pages = new Set(document.getPages().map((page) => page.ref.tag))
  const used = new Set<string>()
  const pending: PDFObject[] = []
  const add = (object: PDFObject | undefined) => {
    if (object) pending.push(object)
  }
  add(context.trailerInfo.Root)
  add(context.trailerInfo.Info)

  // A stack rather than recursion: bookmark lists can run thousands deep.
  for (let object = pending.pop(); object; object = pending.pop()) {
    if (object instanceof PDFRef) {
      if (used.has(object.tag)) continue
      const target = context.lookup(object)
      if (target instanceof PDFDict && target.get(TYPE) === PAGE && !pages.has(object.tag)) continue
      used.add(object.tag)
      add(target)
    } else if (object instanceof PDFDict) {
      for (const [, value] of object.entries()) add(value)
    } else if (object instanceof PDFArray) {
      for (const value of object.asArray()) add(value)
    } else if (object instanceof PDFStream) {
      add(object.dict)
    }
  }

  for (const [ref] of context.enumerateIndirectObjects()) {
    if (!used.has(ref.tag)) context.delete(ref)
  }
}
