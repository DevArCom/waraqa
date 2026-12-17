import type { PDFDocumentProxy, PDFPageProxy, RenderTask, TextLayer } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type { OutlineItem } from '../documents/types'
import type { Matrix } from '../edits/geometry'
import {
  PdfOpenError,
  type OpenedPdf,
  type PageRenderOptions,
  type PageSize,
  type PdfEngine,
  type RenderJob,
  type TextLayerJob,
  type TextRun,
} from './pdf-engine'
import { registerTextLayer } from './text-layer-copy'

type Pdfjs = typeof import('pdfjs-dist')
type OutlineNode = Awaited<ReturnType<PDFDocumentProxy['getOutline']>>[number]
type TextContent = Awaited<ReturnType<PDFPageProxy['getTextContent']>>

/** pdf.js data files copied to /pdfjs by vite-plugin-static-copy (see vite.config.ts). */
const ASSETS = `${import.meta.env.BASE_URL}pdfjs/`

/** Upper bound for one page bitmap, so high zoom on a HiDPI screen stays within memory. */
const MAX_CANVAS_PIXELS = 16_777_216

let pdfjsPromise: Promise<Pdfjs> | null = null

/** pdf.js is large; load it the first time a real PDF is opened, not at startup. */
function loadPdfjs(): Promise<Pdfjs> {
  pdfjsPromise ??= import('pdfjs-dist')
    .then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
      return pdfjs
    })
    .catch((error: unknown) => {
      pdfjsPromise = null
      throw error
    })
  return pdfjsPromise
}

function cancelledError(): Error {
  const error = new Error('Rendering cancelled')
  error.name = 'RenderingCancelledException'
  return error
}

function toOpenError(pdfjs: Pdfjs, error: unknown): PdfOpenError {
  const name = error instanceof Error ? error.name : ''
  if (name === 'PasswordException') {
    const wrong = (error as { code?: unknown }).code === pdfjs.PasswordResponses.INCORRECT_PASSWORD
    return new PdfOpenError(wrong ? 'wrongPassword' : 'needsPassword', error)
  }
  if (name === 'InvalidPDFException') return new PdfOpenError('invalid', error)
  return new PdfOpenError('unknown', error)
}

/** Device pixels per CSS pixel for this page, capped by MAX_CANVAS_PIXELS. */
function outputRatio(cssWidth: number, cssHeight: number): number {
  const ratio = window.devicePixelRatio || 1
  const pixels = cssWidth * cssHeight * ratio * ratio
  return pixels > MAX_CANVAS_PIXELS ? Math.sqrt(MAX_CANVAS_PIXELS / (cssWidth * cssHeight)) : ratio
}

/**
 * The part of pdf.js's viewer that makes text selection behave: while the
 * pointer is down the layer is marked `selecting`, which stretches the
 * end-of-content block over the page so dragging across blank space doesn't
 * jump the selection. (Copying is handled by text-layer-copy.ts.)
 */
function bindSelection(container: HTMLElement, signal: AbortSignal) {
  const end = document.createElement('div')
  end.className = 'endOfContent'
  container.append(end)

  container.addEventListener('pointerdown', () => container.classList.add('selecting'), { signal })
  const stopSelecting = () => container.classList.remove('selecting')
  document.addEventListener('pointerup', stopSelecting, { signal })
  window.addEventListener('blur', stopSelecting, { signal })
}

/**
 * Arabic presentation forms (contextual letter shapes and ligatures such as
 * ﻗ ﺔ ﻻ). pdf.js's own normalisation skips most of the second block, which
 * is the one PDFs use for ordinary letters.
 */
const ARABIC_PRESENTATION_FORMS = /[\uFB50-\uFDFF\uFE70-\uFEFC]+/g

function normalizeCopiedText(pdfjs: Pdfjs, text: string): string {
  const normalized: string = pdfjs.normalizeUnicode(text)
  return normalized
    .replace(ARABIC_PRESENTATION_FORMS, (forms) => forms.normalize('NFKC'))
    .replaceAll('\0', '')
}

function toTextRuns(content: TextContent): TextRun[] {
  return content.items.map((item): TextRun => {
    if (!('str' in item)) return { text: '', dir: 'ltr', x: 0, y: 0, width: 0, height: 0 }
    return {
      text: item.str,
      dir: item.dir === 'rtl' ? 'rtl' : 'ltr',
      x: item.transform[4],
      y: item.transform[5],
      width: item.width,
      height: item.height,
    }
  })
}

async function readPageSizes(doc: PDFDocumentProxy): Promise<PageSize[]> {
  return Promise.all(
    Array.from({ length: doc.numPages }, async (_, index) => {
      const page = await doc.getPage(index + 1)
      const { width, height, transform } = page.getViewport({ scale: 1 })
      return { width, height, transform: transform as unknown as Matrix }
    }),
  )
}

async function resolveDestination(doc: PDFDocumentProxy, dest: OutlineNode['dest']): Promise<number | null> {
  try {
    const explicit = typeof dest === 'string' ? await doc.getDestination(dest) : dest
    const target: unknown = explicit?.[0]
    if (typeof target === 'number' && Number.isInteger(target)) return target + 1
    if (target && typeof target === 'object') {
      return (await doc.getPageIndex(target as Parameters<PDFDocumentProxy['getPageIndex']>[0])) + 1
    }
  } catch {
    // A broken destination only disables that one entry.
  }
  return null
}

async function readOutline(doc: PDFDocumentProxy): Promise<OutlineItem[]> {
  const convert = (nodes: OutlineNode[], parentId: string): Promise<OutlineItem[]> =>
    Promise.all(
      nodes.map(async (node, index) => {
        const id = parentId ? `${parentId}.${index}` : String(index)
        const children = node.items?.length ? await convert(node.items, id) : []
        return {
          id,
          title: node.title.trim() || '…',
          page: await resolveDestination(doc, node.dest),
          children: children.length > 0 ? children : undefined,
        }
      }),
    )
  return convert((await doc.getOutline()) ?? [], '')
}

function wrapDocument(
  pdfjs: Pdfjs,
  doc: PDFDocumentProxy,
  pageSizes: PageSize[],
  outline: OutlineItem[],
): OpenedPdf {
  // One extraction per page, shared by the text layer and search, so the
  // layer's elements and the search runs always line up one to one.
  const textCache = new Map<number, Promise<TextContent>>()
  const textContent = (pageNumber: number) => {
    let content = textCache.get(pageNumber)
    if (!content) {
      content = doc.getPage(pageNumber).then((page) => page.getTextContent())
      content.catch(() => textCache.delete(pageNumber))
      textCache.set(pageNumber, content)
    }
    return content
  }

  return {
    pageCount: doc.numPages,
    pageSizes,
    outline,

    renderPage(pageNumber, canvas, { scale, background }: PageRenderOptions): RenderJob {
      let task: RenderTask | null = null
      let cancelled = false
      const promise = (async () => {
        const page = await doc.getPage(pageNumber)
        if (cancelled) throw cancelledError()
        const viewport = page.getViewport({ scale })
        const ratio = outputRatio(viewport.width, viewport.height)
        canvas.width = Math.floor(viewport.width * ratio)
        canvas.height = Math.floor(viewport.height * ratio)
        task = page.render({
          canvas,
          viewport,
          transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0],
          background,
        })
        await task.promise
      })()
      return {
        promise,
        cancel() {
          cancelled = true
          task?.cancel()
        },
      }
    },

    renderTextLayer(pageNumber, container, scale): TextLayerJob {
      let layer: TextLayer | null = null
      let page: PDFPageProxy | null = null
      let cancelled = false
      let currentScale = scale
      const runs: HTMLElement[] = []
      // pdf.js positions text in CSS that multiplies by this variable, so
      // zooming only has to update it; the spans are not rebuilt.
      const applyScale = () => {
        if (page) container.style.setProperty('--total-scale-factor', String(currentScale * page.userUnit))
      }
      const listeners = new AbortController()
      let unregister: (() => void) | null = null
      const promise = (async () => {
        page = await doc.getPage(pageNumber)
        if (cancelled) throw cancelledError()
        applyScale()
        const content = await textContent(pageNumber)
        if (cancelled) throw cancelledError()
        layer = new pdfjs.TextLayer({
          textContentSource: content,
          container,
          viewport: page.getViewport({ scale: currentScale }),
        })
        await layer.render()
        runs.push(...layer.textDivs)
        bindSelection(container, listeners.signal)
        unregister = registerTextLayer(container, {
          runs: toTextRuns(content),
          elements: layer.textDivs,
          normalize: (text) => normalizeCopiedText(pdfjs, text),
        })
      })()
      return {
        promise,
        runs,
        setScale(nextScale) {
          currentScale = nextScale
          applyScale()
        },
        cancel() {
          cancelled = true
          layer?.cancel()
          listeners.abort()
          unregister?.()
          container.classList.remove('selecting')
          container.replaceChildren()
        },
      }
    },

    async getPageText(pageNumber) {
      return toTextRuns(await textContent(pageNumber))
    },

    destroy() {
      textCache.clear()
      return doc.loadingTask.destroy()
    },
  }
}

export function createPdfjsEngine(): PdfEngine {
  return {
    async open(bytes, password) {
      const pdfjs = await loadPdfjs()
      const task = pdfjs.getDocument({
        data: bytes,
        password,
        cMapUrl: `${ASSETS}cmaps/`,
        standardFontDataUrl: `${ASSETS}standard_fonts/`,
        wasmUrl: `${ASSETS}wasm/`,
        iccUrl: `${ASSETS}iccs/`,
      })
      let doc: PDFDocumentProxy
      try {
        doc = await task.promise
      } catch (error) {
        // Each attempt has its own worker; a failed one (a wrong password,
        // a broken file) must not keep it and the file's bytes alive.
        void task.destroy()
        throw toOpenError(pdfjs, error)
      }
      try {
        const [pageSizes, outline] = await Promise.all([readPageSizes(doc), readOutline(doc)])
        return wrapDocument(pdfjs, doc, pageSizes, outline)
      } catch (error) {
        await doc.loadingTask.destroy()
        throw toOpenError(pdfjs, error)
      }
    },
  }
}
