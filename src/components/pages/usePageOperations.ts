import { useCallback } from 'react'
import { documentFromFile } from '../../core/documents/from-file'
import { formatPageRanges } from '../../core/documents/page-ranges'
import type { PdfDocument } from '../../core/documents/types'
import { newAnnotationId, type Annotation } from '../../core/edits/types'
import type { PdfSource } from '../../core/export/pdf-writer-errors'
import type { PdfFileHandle } from '../../core/files/file-adapter'
import { memoryFile } from '../../core/files/memory-file'
import { getPdfPasswords, replacePdf, setSavePassword } from '../../core/pdf/pdf-session'
import { useLocale } from '../../i18n/locale-context'
import { useEdits } from '../../state/edits-context'
import { useViewer } from '../../state/viewer-context'

// pdf-lib is loaded the first time pages are merged, extracted or deleted.
const loadWriter = () => import('../../core/export/pdf-writer')

/** One PDF to merge: an open document, or a file chosen for the merge only. */
export interface MergeItem {
  key: string
  name: string
  file: PdfFileHandle
  /** Set for open documents, whose password and annotations come along. */
  documentId?: string
  pageCount?: number
}

function baseName(name: string) {
  return name.replace(/\.pdf$/i, '')
}

async function sourceOf(file: PdfFileHandle, documentId?: string): Promise<PdfSource> {
  return { bytes: await file.read(), password: documentId ? getPdfPasswords(documentId).open : undefined }
}

/** Copies of `annotations` for a new document, on the pages `pageFor` gives (none: left out). */
function carryAnnotations(annotations: readonly Annotation[], pageFor: (page: number) => number | undefined) {
  return annotations.flatMap((annotation) => {
    const page = pageFor(annotation.page)
    return page ? [{ ...annotation, id: newAnnotationId(), page }] : []
  })
}

/**
 * Merging, extracting and deleting pages. New documents open in a new tab
 * and exist only in memory until saved; deleting rebuilds the document in
 * place. Annotations follow their pages. Each call throws on failure
 * (PdfSourceError when a source can't be read).
 */
export function usePageOperations() {
  const { actions } = useViewer()
  const { state: editsState, actions: edits } = useEdits()
  const { t } = useLocale()

  const annotationsOf = useCallback(
    (documentId: string | undefined) => (documentId ? (editsState.documents[documentId]?.annotations ?? []) : []),
    [editsState],
  )

  /** Opens bytes made in the app as a new tab, marked unsaved. */
  const openMade = useCallback(
    (name: string, bytes: Uint8Array, annotations: Annotation[], protect: string | undefined) => {
      const file = memoryFile(name, bytes)
      setSavePassword(file.id, protect)
      actions.openDocuments([documentFromFile(file)])
      if (annotations.length > 0) edits.add(file.id, annotations)
      else edits.touch(file.id)
    },
    [actions, edits],
  )

  const merge = useCallback(
    async (items: readonly MergeItem[]) => {
      const { mergePdfs } = await loadWriter()
      const sources = await Promise.all(items.map((item) => sourceOf(item.file, item.documentId)))
      const { bytes, pageCounts } = await mergePdfs(sources)

      const annotations: Annotation[] = []
      let offset = 0
      for (const [index, item] of items.entries()) {
        const before = offset
        annotations.push(...carryAnnotations(annotationsOf(item.documentId), (page) => before + page))
        offset += pageCounts[index]
      }
      // A copy of protected documents stays protected, with the first one's password.
      const protect = items
        .map((item) => (item.documentId ? getPdfPasswords(item.documentId).protect : undefined))
        .find((password) => password !== undefined)
      openMade(t('mergedName', { name: baseName(items[0].name) }), bytes, annotations, protect)
    },
    [annotationsOf, openMade, t],
  )

  const extract = useCallback(
    async (document: PdfDocument, file: PdfFileHandle, pages: readonly number[]) => {
      const { keepPages } = await loadWriter()
      const bytes = await keepPages(await sourceOf(file, document.id), pages)
      const position = new Map(pages.map((page, index) => [page, index + 1]))
      const annotations = carryAnnotations(annotationsOf(document.id), (page) => position.get(page))
      const name = t('extractedName', { name: baseName(document.name), pages: formatPageRanges(pages) })
      openMade(name, bytes, annotations, getPdfPasswords(document.id).protect)
    },
    [annotationsOf, openMade, t],
  )

  /** Deletes `pages` from the document; `current` is the page being read, to stay near. */
  const remove = useCallback(
    async (document: PdfDocument, file: PdfFileHandle, pages: readonly number[], current: number) => {
      const { keepPages } = await loadWriter()
      const removed = new Set(pages)
      const kept = document.pages.map((_, index) => index + 1).filter((page) => !removed.has(page))
      const bytes = await keepPages(await sourceOf(file, document.id), kept)

      const rebuilt = memoryFile(document.name, bytes, { id: document.id, path: file.path })
      const pdf = await replacePdf(document.id, await rebuilt.read())
      const pageMap = document.pages.map((_, index) => {
        const at = kept.indexOf(index + 1)
        return at === -1 ? null : at + 1
      })
      // Stay on the page being read, or the first one after it that's left.
      const next = kept.findIndex((page) => page >= current)
      actions.documentReplaced(
        document.id,
        rebuilt,
        pdf.pageSizes.map(({ width, height, transform }) => ({ width, height, transform })),
        pdf.outline,
        next === -1 ? kept.length : next + 1,
      )
      edits.remapPages(document.id, pageMap)
    },
    [actions, edits],
  )

  return { merge, extract, remove }
}
