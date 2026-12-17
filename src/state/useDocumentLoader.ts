import { useCallback, useEffect, useRef } from 'react'
import type { PdfFileHandle } from '../core/files/file-adapter'
import { PdfOpenError } from '../core/pdf/pdf-engine'
import { openPdf, releasePdf } from '../core/pdf/pdf-session'
import { useViewer } from './viewer-context'

/**
 * Opens files that were added as `loading` documents, retries locked ones
 * with the password the reader gives, and frees a PDF's memory once its tab
 * is closed (including tabs closed while an attempt is still running).
 */
export function useDocumentLoader() {
  const { state, actions } = useViewer()
  /** Documents with an attempt running or a PDF open. */
  const started = useRef(new Set<string>())
  const openIds = useRef(new Set<string>())
  const documents = useRef(state.documents)

  const attempt = useCallback(
    (id: string, file: PdfFileHandle, password?: string) => {
      started.current.add(id)
      void (async () => {
        try {
          // Read the file for every attempt: the engine keeps the bytes it is given.
          const pdf = await openPdf(id, await file.read(), password)
          if (!openIds.current.has(id)) {
            await releasePdf(id)
            return
          }
          actions.documentLoaded(
            id,
            pdf.pageSizes.map(({ width, height, transform }) => ({ width, height, transform })),
            pdf.outline,
          )
        } catch (error) {
          // Nothing stays open after a failed attempt.
          started.current.delete(id)
          if (openIds.current.has(id)) {
            actions.documentFailed(id, error instanceof PdfOpenError ? error.reason : 'unknown')
          }
        }
      })()
    },
    [actions],
  )

  useEffect(() => {
    documents.current = state.documents
    const ids = new Set(state.documents.map((d) => d.id))
    openIds.current = ids

    for (const id of started.current) {
      if (!ids.has(id)) {
        started.current.delete(id)
        void releasePdf(id)
      }
    }

    for (const doc of state.documents) {
      if (doc.source.kind !== 'file' || doc.status.state !== 'loading') continue
      if (started.current.has(doc.id)) continue
      attempt(doc.id, doc.source.file)
    }
  }, [state.documents, attempt])

  /** Tries to open a locked document with `password`. */
  const unlock = useCallback(
    (id: string, password: string) => {
      const doc = documents.current.find((d) => d.id === id)
      if (!doc || doc.source.kind !== 'file') return
      if (doc.status.state !== 'locked' || doc.status.checking || started.current.has(id)) return
      actions.documentUnlocking(id)
      attempt(id, doc.source.file, password)
    },
    [actions, attempt],
  )

  return { unlock }
}
