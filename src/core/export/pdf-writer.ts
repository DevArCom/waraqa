import {
  concatTransformationMatrix,
  drawObject,
  EncryptedPDFError,
  fill,
  fillAndStroke,
  lineTo,
  moveTo,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFRef,
  PDFStream,
  PDFString,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  setFillingRgbColor,
  setGraphicsState,
  setLineCap,
  setLineWidth,
  setStrokingRgbColor,
  stroke,
  type PDFContext,
  type PDFImage,
  type PDFObject,
  type PDFPage,
} from '@cantoo/pdf-lib'
import type { ExportHighlight, ExportItem, ExportNote } from '../edits/export-items'
import { NOTE_ICON_POINTS, type PdfRect } from '../edits/geometry'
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

export interface WriteOptions {
  /** Protects the copy with this password (AES-256), for opening it and for every permission. */
  protect?: string
}

/**
 * The document with the reader's edits made part of it: highlights and
 * notes as standard annotations (Highlight and Text, the kinds every PDF
 * reader shows and lists), signatures drawn into the page as images.
 */
export async function writeEdits(
  source: PdfSource,
  items: readonly ExportItem[],
  options: WriteOptions = {},
): Promise<Uint8Array> {
  const document = await loadPdf(source)
  const pages = document.getPages()
  const images = new Map<Uint8Array, PDFImage>()

  for (const item of items) {
    const page = pages[item.page - 1]
    if (!page) continue
    if (item.kind === 'signature') {
      let image = images.get(item.png)
      if (!image) {
        image = await document.embedPng(item.png)
        images.set(item.png, image)
      }
      const name = page.node.newXObject('Image', image.ref)
      page.pushOperators(
        pushGraphicsState(),
        concatTransformationMatrix(...item.placement),
        drawObject(name),
        popGraphicsState(),
      )
    } else {
      const annotation = item.kind === 'highlight' ? highlight(document.context, page, item) : note(document.context, page, item)
      page.node.addAnnot(document.context.register(annotation))
    }
  }
  if (items.length > 0) document.setModificationDate(new Date())
  return finish(document, options.protect)
}

/** What highlights and notes share: the standard markup annotation entries. */
function markup(page: PDFPage, item: ExportHighlight | ExportNote, rect: PdfRect) {
  return {
    Type: 'Annot',
    Rect: [rect.x, rect.y, rect.x + rect.width, rect.y + rect.height],
    P: page.ref,
    // Print with the page.
    F: 4,
    C: item.color,
    // Text strings as UTF-16BE with a byte order mark, so Arabic reads
    // correctly everywhere.
    Contents: item.note ? PDFHexString.fromText(item.note) : undefined,
    NM: PDFHexString.fromText(item.id),
    M: PDFString.fromDate(item.modified),
    CreationDate: PDFString.fromDate(item.created),
  }
}

function highlight(context: PDFContext, page: PDFPage, item: ExportHighlight): PDFDict {
  const box = bounds(item.rects)
  // Multiply, as on screen: the colour tints the page and the text stays dark.
  const appearance = context.formXObject(
    [
      setGraphicsState('Multiply'),
      setFillingRgbColor(...item.color),
      ...item.rects.map((r) => rectangle(r.x, r.y, r.width, r.height)),
      fill(),
    ],
    {
      BBox: [box.x, box.y, box.x + box.width, box.y + box.height],
      Resources: { ExtGState: { Multiply: { Type: 'ExtGState', BM: 'Multiply' } } },
    },
  )
  return context.obj({
    ...markup(page, item, box),
    Subtype: 'Highlight',
    // Each line's corners: top left, top right, bottom left, bottom right.
    QuadPoints: item.rects.flatMap((r) => [r.x, r.y + r.height, r.x + r.width, r.y + r.height, r.x, r.y, r.x + r.width, r.y]),
    AP: { N: context.register(appearance) },
  })
}

function note(context: PDFContext, page: PDFPage, item: ExportNote): PDFDict {
  const size = NOTE_ICON_POINTS
  const [r, g, b] = item.color
  // A note card: the colour with a darker edge and three lines of "writing".
  const appearance = context.formXObject(
    [
      setFillingRgbColor(r, g, b),
      setStrokingRgbColor(r * 0.6, g * 0.6, b * 0.6),
      setLineWidth(1),
      rectangle(1, 1, size - 2, size - 2),
      fillAndStroke(),
      setStrokingRgbColor(0.22, 0.22, 0.22),
      setLineWidth(1.4),
      setLineCap(1),
      moveTo(5, 14),
      lineTo(15, 14),
      moveTo(5, 10),
      lineTo(15, 10),
      moveTo(5, 6),
      lineTo(11, 6),
      stroke(),
    ],
    // Upright on screen whatever the page's rotation.
    { BBox: [0, 0, size, size], Matrix: [...item.upright] },
  )
  return context.obj({
    ...markup(page, item, item.rect),
    Subtype: 'Text',
    Name: 'Comment',
    Open: false,
    AP: { N: context.register(appearance) },
  })
}

function bounds(rects: readonly PdfRect[]): PdfRect {
  const x = Math.min(...rects.map((r) => r.x))
  const y = Math.min(...rects.map((r) => r.y))
  const right = Math.max(...rects.map((r) => r.x + r.width))
  const top = Math.max(...rects.map((r) => r.y + r.height))
  return { x, y, width: right - x, height: top - y }
}

async function finish(document: PDFDocument, protect?: string): Promise<Uint8Array> {
  dropUnreachable(document)
  if (protect) {
    document.encrypt({
      userPassword: protect,
      ownerPassword: protect,
      permissions: {
        printing: 'highResolution',
        modifying: true,
        copying: true,
        annotating: true,
        fillingForms: true,
        contentAccessibility: true,
        documentAssembly: true,
      },
    })
  }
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
  add(context.trailerInfo.Encrypt)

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
