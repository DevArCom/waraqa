import { createContext, useContext } from 'react'
import type { MarkColor } from '../core/edits/colors'
import type { PdfRect } from '../core/edits/geometry'
import type { Annotation } from '../core/edits/types'
import type { DocumentEdits, EditsState } from './edits-state'

export interface EditsActions {
  add(documentId: string, annotations: Annotation[]): void
  setNote(documentId: string, id: string, note: string): void
  setColor(documentId: string, id: string, color: MarkColor): void
  /** Moves or resizes a signature. */
  setRect(documentId: string, id: string, rect: PdfRect): void
  remove(documentId: string, id: string): void
  /** Forgets a closed document's edits. */
  discard(documentId: string): void
  /** The colour for the next highlight or note. */
  chooseColor(color: MarkColor): void
  /** Asks the viewer to show an annotation: scroll to it, flash it and open it. */
  focus(documentId: string, id: string): void
  /** Listens for focus requests. Returns the undo. */
  onFocus(listener: (documentId: string, id: string) => void): () => void
  /** Marks a document changed by something other than an annotation (page edits). */
  touch(documentId: string): void
  /**
   * The document was saved with `annotations` (the list as it was when
   * saving began): nothing is unsaved any more, unless it changed since.
   */
  saved(documentId: string, annotations?: readonly Annotation[]): void
  /** Pages were deleted: `pageMap[old page - 1]` is the new page, or null if it is gone. */
  remapPages(documentId: string, pageMap: ReadonlyArray<number | null>): void
}

export interface EditsContextValue {
  state: EditsState
  actions: EditsActions
}

export const EditsContext = createContext<EditsContextValue | null>(null)

export function useEdits(): EditsContextValue {
  const value = useContext(EditsContext)
  if (!value) throw new Error('useEdits must be used inside <EditsProvider>')
  return value
}

const NO_EDITS: DocumentEdits = { annotations: [], dirty: false }

/** One document's annotations and unsaved state. */
export function useDocumentEdits(documentId: string): DocumentEdits {
  return useEdits().state.documents[documentId] ?? NO_EDITS
}
