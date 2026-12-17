import { useMemo, useReducer, type ReactNode } from 'react'
import { ViewerContext, type ViewerActions } from './viewer-context'
import { createInitialState, viewerReducer } from './viewer-state'

export function ViewerProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(viewerReducer, undefined, createInitialState)

  // dispatch is stable, so the actions object is created once and never
  // re-renders the components that only use actions.
  const actions = useMemo<ViewerActions>(
    () => ({
      openDocuments: (documents) => dispatch({ type: 'open', documents: [...documents] }),
      closeDocument: (id) => dispatch({ type: 'close', id }),
      documentLoaded: (id, pages, outline) => dispatch({ type: 'loaded', id, pages, outline }),
      documentReplaced: (id, file, pages, outline, page) =>
        dispatch({ type: 'replaced', id, file, pages, outline, page }),
      documentSaved: (id, file, name) => dispatch({ type: 'saved', id, file, name }),
      documentFailed: (id, reason) => dispatch({ type: 'failed', id, reason }),
      documentUnlocking: (id) => dispatch({ type: 'unlocking', id }),
      activateDocument: (id) => dispatch({ type: 'activate', id }),
      setZoom: (id, zoom) => dispatch({ type: 'setZoom', id, zoom }),
      zoomIn: (id) => dispatch({ type: 'stepZoom', id, direction: 'in' }),
      zoomOut: (id) => dispatch({ type: 'stepZoom', id, direction: 'out' }),
      fitInitialZoom: (id, zoom) => dispatch({ type: 'fitInitialZoom', id, zoom }),
      pageScrolled: (id, page) => dispatch({ type: 'pageScrolled', id, page }),
      goToPage: (id, page) => dispatch({ type: 'goToPage', id, page }),
      setSidebarOpen: (open) => dispatch({ type: 'setSidebarOpen', open }),
      toggleSidebar: () => dispatch({ type: 'toggleSidebar' }),
      setSidebarTab: (tab) => dispatch({ type: 'setSidebarTab', tab }),
      setTool: (tool) => dispatch({ type: 'setTool', tool }),
      openSearch: () => dispatch({ type: 'openSearch' }),
      closeSearch: () => dispatch({ type: 'closeSearch' }),
      setSearchQuery: (query) => dispatch({ type: 'setSearchQuery', query }),
      setSearchIndex: (index) => dispatch({ type: 'setSearchIndex', index }),
    }),
    [],
  )

  const value = useMemo(() => ({ state, actions }), [state, actions])
  return <ViewerContext value={value}>{children}</ViewerContext>
}
