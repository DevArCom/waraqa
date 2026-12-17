import { useEffect, useRef } from 'react'
import { PdfOpenError } from '../core/pdf/pdf-engine'
import { openPdf, releasePdf } from '../core/pdf/pdf-session'
import { useViewer } from './viewer-context'

/**
 * Opens files that were added as `loading` documents, and frees a PDF's
 * memory once its tab is closed (including tabs closed while still loading).
 */
export function useDocumentLoader() {
  const { state, actions } = useViewer()
  const started = useRef(new Set<string>())
  const openIds = useRef(new Set<string>())

  useEffect(() => {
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
      started.current.add(doc.id)
      const { id } = doc
      const { file } = doc.source

      void (async () => {
        try {
          const pdf = await openPdf(id, await file.read())
          if (!openIds.current.has(id)) {
            await releasePdf(id)
            return
          }
          actions.documentLoaded(
            id,
            pdf.pageSizes.map(({ width, height }) => ({ width, height })),
            pdf.outline,
          )
        } catch (error) {
          if (openIds.current.has(id)) {
            actions.documentFailed(id, error instanceof PdfOpenError ? error.reason : 'unknown')
          }
        }
      })()
    }
  }, [state.documents, actions])
}
