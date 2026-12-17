import { DEFAULT_MARK_COLOR, type MarkColor } from '../core/edits/colors'
import type { PdfRect } from '../core/edits/geometry'
import type { Annotation } from '../core/edits/types'

/*
 * The reader's changes to each open document, kept apart from the viewer
 * state: annotations, and whether anything changed since the last save.
 */

export interface DocumentEdits {
  annotations: Annotation[]
  /** Something changed since the document was opened or last saved. */
  dirty: boolean
}

export interface EditsState {
  documents: Record<string, DocumentEdits>
  /** Colour for the next highlight or note. */
  color: MarkColor
}

export type EditsAction =
  | { type: 'add'; documentId: string; annotations: Annotation[] }
  | { type: 'setNote'; documentId: string; id: string; note: string }
  | { type: 'setColor'; documentId: string; id: string; color: MarkColor }
  | { type: 'setRect'; documentId: string; id: string; rect: PdfRect }
  | { type: 'remove'; documentId: string; id: string }
  | { type: 'discard'; documentId: string }
  | { type: 'chooseColor'; color: MarkColor }
  | { type: 'touch'; documentId: string }
  | { type: 'saved'; documentId: string; annotations?: readonly Annotation[] }
  | { type: 'remapPages'; documentId: string; pageMap: ReadonlyArray<number | null> }

export function createEditsState(): EditsState {
  return { documents: {}, color: DEFAULT_MARK_COLOR }
}

const EMPTY: DocumentEdits = { annotations: [], dirty: false }

function withDocument(
  state: EditsState,
  documentId: string,
  change: (edits: DocumentEdits) => DocumentEdits,
): EditsState {
  const current = state.documents[documentId] ?? EMPTY
  const next = change(current)
  if (next === current) return state
  return { ...state, documents: { ...state.documents, [documentId]: next } }
}

/** Applies `change` to one annotation, marking the document changed. */
function updateAnnotation(
  state: EditsState,
  documentId: string,
  id: string,
  change: (annotation: Annotation) => Annotation,
): EditsState {
  return withDocument(state, documentId, (edits) => {
    let changed = false
    const annotations = edits.annotations.map((annotation) => {
      if (annotation.id !== id) return annotation
      const next = change(annotation)
      if (next === annotation) return annotation
      changed = true
      return { ...next, modified: Date.now() }
    })
    return changed ? { annotations, dirty: true } : edits
  })
}

export function editsReducer(state: EditsState, action: EditsAction): EditsState {
  switch (action.type) {
    case 'add':
      if (action.annotations.length === 0) return state
      return withDocument(state, action.documentId, (edits) => ({
        annotations: [...edits.annotations, ...action.annotations],
        dirty: true,
      }))

    case 'setNote':
      return updateAnnotation(state, action.documentId, action.id, (a) =>
        a.kind === 'signature' || a.note === action.note ? a : { ...a, note: action.note },
      )

    case 'setColor':
      return updateAnnotation(state, action.documentId, action.id, (a) =>
        a.kind === 'signature' || a.color === action.color ? a : { ...a, color: action.color },
      )

    case 'setRect':
      return updateAnnotation(state, action.documentId, action.id, (a) =>
        a.kind === 'signature' ? { ...a, rect: action.rect } : a,
      )

    case 'remove':
      return withDocument(state, action.documentId, (edits) => {
        const annotations = edits.annotations.filter((a) => a.id !== action.id)
        return annotations.length === edits.annotations.length ? edits : { annotations, dirty: true }
      })

    case 'discard': {
      if (!(action.documentId in state.documents)) return state
      const documents = { ...state.documents }
      delete documents[action.documentId]
      return { ...state, documents }
    }

    case 'chooseColor':
      return state.color === action.color ? state : { ...state, color: action.color }

    case 'touch':
      return withDocument(state, action.documentId, (edits) => (edits.dirty ? edits : { ...edits, dirty: true }))

    case 'saved':
      // Changes made while the file was being written aren't in it: they stay unsaved.
      return withDocument(state, action.documentId, (edits) =>
        !edits.dirty || (action.annotations && edits.annotations !== action.annotations)
          ? edits
          : { ...edits, dirty: false },
      )

    case 'remapPages':
      // After pages are deleted: annotations on removed pages go, the rest
      // follow their page to its new number.
      return withDocument(state, action.documentId, (edits) => ({
        annotations: edits.annotations.flatMap((a) => {
          const page = action.pageMap[a.page - 1]
          return page ? [{ ...a, page }] : []
        }),
        dirty: true,
      }))
  }
}
