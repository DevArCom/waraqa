import { useCallback, useState } from 'react'
import type { PdfDocument } from '../core/documents/types'
import { exportItems } from '../core/edits/export-items'
import { useFileAdapter } from '../core/files/file-adapter-context'
import { memoryFile } from '../core/files/memory-file'
import { getPdfPasswords } from '../core/pdf/pdf-session'
import { useEdits } from './edits-context'
import { useViewer } from './viewer-context'

export type SaveResult = { status: 'saved'; name: string } | { status: 'cancelled' } | { status: 'failed' }

/**
 * Saves a document as a standard PDF with its highlights, notes, signatures
 * and page changes written in. Always "save as": the reader picks where on
 * the desktop, and the web downloads it. A file opened with a password is
 * saved with the same password.
 */
export function useSaveDocument() {
  const { actions } = useViewer()
  const { state: editsState, actions: edits } = useEdits()
  const adapter = useFileAdapter()
  const [savingId, setSavingId] = useState<string | null>(null)

  const save = useCallback(
    async (document: PdfDocument): Promise<SaveResult | null> => {
      if (document.source.kind !== 'file' || document.status.state !== 'ready') return null
      const { file } = document.source
      const annotations = editsState.documents[document.id]?.annotations ?? []
      setSavingId(document.id)
      try {
        const bytes = await file.read()
        const { open, protect } = getPdfPasswords(document.id)
        // pdf-lib, loaded on first use.
        const { writeEdits } = await import('../core/export/pdf-writer')
        const items = exportItems(
          annotations,
          document.pages.map((page) => page.transform),
        )
        const output = await writeEdits({ bytes, password: open }, items, { protect })
        const saved = await adapter.saveFile(document.name, output, file)
        if (!saved) return { status: 'cancelled' }

        // Edits stay editable, so the next save starts again from these
        // bytes, kept in memory: the reader may have saved over the very
        // file they came from.
        actions.documentSaved(
          document.id,
          memoryFile(saved.name, bytes, { id: document.id, path: saved.path ?? file.path }),
          saved.name,
        )
        edits.saved(document.id, annotations)
        return { status: 'saved', name: saved.name }
      } catch (error) {
        console.error(error)
        return { status: 'failed' }
      } finally {
        setSavingId(null)
      }
    },
    [actions, adapter, edits, editsState],
  )

  return { save, savingId }
}
