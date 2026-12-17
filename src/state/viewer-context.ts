import { createContext, useContext } from 'react'
import type { OutlineItem, PageInfo, PdfDocument } from '../core/documents/types'
import type { PdfFileHandle } from '../core/files/file-adapter'
import type { PdfOpenFailure } from '../core/pdf/pdf-engine'
import type { ReadingTool, SidebarTab, ViewerState } from './viewer-state'

export interface ViewerActions {
  openDocuments(documents: readonly PdfDocument[]): void
  closeDocument(id: string): void
  /** A file finished opening in the PDF engine. */
  documentLoaded(id: string, pages: PageInfo[], outline: OutlineItem[]): void
  /** The document's pages were rebuilt (some deleted) into `file`; shows `page` of the new ones. */
  documentReplaced(id: string, file: PdfFileHandle, pages: PageInfo[], outline: OutlineItem[], page: number): void
  /** The document was saved as `name`; it goes on from `file`, the bytes it was saved from. */
  documentSaved(id: string, file: PdfFileHandle, name: string): void
  documentFailed(id: string, reason: PdfOpenFailure): void
  /** A password was given for a locked document and is being checked. */
  documentUnlocking(id: string): void
  activateDocument(id: string): void
  setZoom(id: string, zoom: number): void
  zoomIn(id: string): void
  zoomOut(id: string): void
  /** First view only: shrink the page to fit the window. Later calls do nothing. */
  fitInitialZoom(id: string, zoom: number): void
  /** Report the page the reader scrolled to. Does not move the viewport. */
  pageScrolled(id: string, page: number): void
  /** Move the viewport to a page (thumbnails, outline, page input, search). */
  goToPage(id: string, page: number): void
  setSidebarOpen(open: boolean): void
  toggleSidebar(): void
  setSidebarTab(tab: SidebarTab): void
  setTool(tool: ReadingTool): void
  openSearch(): void
  closeSearch(): void
  setSearchQuery(query: string): void
  setSearchIndex(index: number): void
}

export interface ViewerContextValue {
  state: ViewerState
  actions: ViewerActions
}

export const ViewerContext = createContext<ViewerContextValue | null>(null)

export function useViewer(): ViewerContextValue {
  const value = useContext(ViewerContext)
  if (!value) throw new Error('useViewer must be used inside <ViewerProvider>')
  return value
}

/** The active document and its view state, or null when nothing is open. */
export function useActiveDocument() {
  const { state } = useViewer()
  const document = state.documents.find((d) => d.id === state.activeId)
  if (!document) return null
  return { document, view: state.views[document.id] }
}
