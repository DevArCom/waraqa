import { useMemo, useReducer, useRef, type ReactNode } from 'react'
import { EditsContext, type EditsActions } from './edits-context'
import { createEditsState, editsReducer } from './edits-state'

export function EditsProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(editsReducer, undefined, createEditsState)
  // Showing an annotation is a one-off request to the viewer, not state to keep.
  const focusListeners = useRef(new Set<(documentId: string, id: string) => void>())

  const actions = useMemo<EditsActions>(
    () => ({
      add: (documentId, annotations) => dispatch({ type: 'add', documentId, annotations }),
      setNote: (documentId, id, note) => dispatch({ type: 'setNote', documentId, id, note }),
      setColor: (documentId, id, color) => dispatch({ type: 'setColor', documentId, id, color }),
      setRect: (documentId, id, rect) => dispatch({ type: 'setRect', documentId, id, rect }),
      remove: (documentId, id) => dispatch({ type: 'remove', documentId, id }),
      discard: (documentId) => dispatch({ type: 'discard', documentId }),
      chooseColor: (color) => dispatch({ type: 'chooseColor', color }),
      focus: (documentId, id) => {
        for (const listener of focusListeners.current) listener(documentId, id)
      },
      onFocus: (listener) => {
        const listeners = focusListeners.current
        listeners.add(listener)
        return () => {
          listeners.delete(listener)
        }
      },
      touch: (documentId) => dispatch({ type: 'touch', documentId }),
      saved: (documentId, annotations) => dispatch({ type: 'saved', documentId, annotations }),
      remapPages: (documentId, pageMap) => dispatch({ type: 'remapPages', documentId, pageMap }),
    }),
    [],
  )

  const value = useMemo(() => ({ state, actions }), [state, actions])
  return <EditsContext value={value}>{children}</EditsContext>
}
