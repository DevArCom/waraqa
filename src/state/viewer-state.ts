import type { OutlineItem, PageInfo, PdfDocument } from '../core/documents/types'
import type { PdfFileHandle } from '../core/files/file-adapter'
import type { PdfOpenFailure } from '../core/pdf/pdf-engine'

export type SidebarTab = 'thumbnails' | 'outline' | 'notes'
export type ReadingTool = 'none' | 'highlight' | 'note'

export interface DocumentView {
  zoom: number
  /** 1-based page currently most visible. */
  page: number
  /** Bumped when navigation (not scrolling) asks the viewer to move to `page`. */
  jump: number
  /** Whether the first-view fit to the window width has run. */
  fitted: boolean
}

export interface SearchState {
  open: boolean
  query: string
  /** Index of the active match in the current document's match list. */
  index: number
}

export interface ViewerState {
  documents: PdfDocument[]
  activeId: string | null
  views: Record<string, DocumentView>
  sidebarOpen: boolean
  sidebarTab: SidebarTab
  tool: ReadingTool
  search: SearchState
}

export type ViewerAction =
  | { type: 'open'; documents: PdfDocument[] }
  | { type: 'close'; id: string }
  | { type: 'loaded'; id: string; pages: PageInfo[]; outline: OutlineItem[] }
  | { type: 'replaced'; id: string; file: PdfFileHandle; pages: PageInfo[]; outline: OutlineItem[]; page: number }
  | { type: 'saved'; id: string; file: PdfFileHandle; name: string }
  | { type: 'failed'; id: string; reason: PdfOpenFailure }
  | { type: 'unlocking'; id: string }
  | { type: 'activate'; id: string }
  | { type: 'setZoom'; id: string; zoom: number }
  | { type: 'stepZoom'; id: string; direction: 'in' | 'out' }
  | { type: 'fitInitialZoom'; id: string; zoom: number }
  | { type: 'pageScrolled'; id: string; page: number }
  | { type: 'goToPage'; id: string; page: number }
  | { type: 'setSidebarOpen'; open: boolean }
  | { type: 'toggleSidebar' }
  | { type: 'setSidebarTab'; tab: SidebarTab }
  | { type: 'setTool'; tool: ReadingTool }
  | { type: 'openSearch' }
  | { type: 'closeSearch' }
  | { type: 'setSearchQuery'; query: string }
  | { type: 'setSearchIndex'; index: number }

export const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3] as const
export const MIN_ZOOM = ZOOM_STEPS[0]
export const MAX_ZOOM = ZOOM_STEPS[ZOOM_STEPS.length - 1]

export function nextZoom(zoom: number): number {
  return ZOOM_STEPS.find((step) => step > zoom + 0.001) ?? MAX_ZOOM
}

export function previousZoom(zoom: number): number {
  return [...ZOOM_STEPS].reverse().find((step) => step < zoom - 0.001) ?? MIN_ZOOM
}

export function createInitialState(): ViewerState {
  return {
    documents: [],
    activeId: null,
    views: {},
    // Start with the sidebar closed on narrow screens, where it overlays the page.
    sidebarOpen: window.matchMedia('(min-width: 768px)').matches,
    sidebarTab: 'thumbnails',
    tool: 'none',
    search: { open: false, query: '', index: 0 },
  }
}

function updateView(state: ViewerState, id: string, patch: Partial<DocumentView>): ViewerState {
  const view = state.views[id]
  if (!view) return state
  return { ...state, views: { ...state.views, [id]: { ...view, ...patch } } }
}

function updateDocument(state: ViewerState, id: string, patch: Partial<PdfDocument>): ViewerState {
  if (!state.documents.some((d) => d.id === id)) return state
  return {
    ...state,
    documents: state.documents.map((d) => (d.id === id ? { ...d, ...patch } : d)),
  }
}

function clampPage(state: ViewerState, id: string, page: number): number {
  const doc = state.documents.find((d) => d.id === id)
  const count = doc?.pages.length ?? 1
  return Math.min(Math.max(1, Math.round(page)), count)
}

export function viewerReducer(state: ViewerState, action: ViewerAction): ViewerState {
  switch (action.type) {
    case 'open': {
      if (action.documents.length === 0) return state
      const known = new Set(state.documents.map((d) => d.id))
      const added = action.documents.filter((d) => !known.has(d.id))
      const views = { ...state.views }
      for (const doc of added) views[doc.id] = { zoom: 1, page: 1, jump: 0, fitted: false }
      return {
        ...state,
        documents: [...state.documents, ...added],
        views,
        // Reopening a document that is already open just brings it to the front.
        activeId: action.documents[0].id,
        search: { ...state.search, index: 0 },
      }
    }

    case 'close': {
      const index = state.documents.findIndex((d) => d.id === action.id)
      if (index === -1) return state
      const documents = state.documents.filter((d) => d.id !== action.id)
      const views = { ...state.views }
      delete views[action.id]
      let activeId = state.activeId
      if (activeId === action.id) {
        const neighbour = documents[index] ?? documents[index - 1]
        activeId = neighbour?.id ?? null
      }
      return { ...state, documents, views, activeId }
    }

    case 'loaded':
      return updateDocument(state, action.id, {
        pages: action.pages,
        outline: action.outline,
        status: { state: 'ready' },
      })

    case 'replaced': {
      const doc = state.documents.find((d) => d.id === action.id)
      const view = state.views[action.id]
      if (!doc || !view) return state
      const next = updateDocument(state, action.id, {
        source: { kind: 'file', file: action.file },
        sizeBytes: action.file.sizeBytes,
        pages: action.pages,
        outline: action.outline,
        status: { state: 'ready' },
        revision: (doc.revision ?? 0) + 1,
      })
      const page = Math.min(Math.max(1, action.page), action.pages.length)
      return {
        ...updateView(next, action.id, { page, jump: view.jump + 1 }),
        search: { ...state.search, index: 0 },
      }
    }

    case 'saved':
      return updateDocument(state, action.id, { source: { kind: 'file', file: action.file }, name: action.name })

    case 'failed': {
      const { reason } = action
      if (reason === 'needsPassword' || reason === 'wrongPassword') {
        return updateDocument(state, action.id, {
          status: { state: 'locked', checking: false, wrongPassword: reason === 'wrongPassword' },
        })
      }
      return updateDocument(state, action.id, { status: { state: 'failed', reason } })
    }

    case 'unlocking':
      return updateDocument(state, action.id, {
        status: { state: 'locked', checking: true, wrongPassword: false },
      })

    case 'activate':
      if (state.activeId === action.id) return state
      return { ...state, activeId: action.id, search: { ...state.search, index: 0 } }

    case 'setZoom': {
      const zoom = Math.min(Math.max(action.zoom, MIN_ZOOM), MAX_ZOOM)
      return updateView(state, action.id, { zoom })
    }

    case 'stepZoom': {
      const current = state.views[action.id]?.zoom ?? 1
      const zoom = action.direction === 'in' ? nextZoom(current) : previousZoom(current)
      return updateView(state, action.id, { zoom })
    }

    case 'fitInitialZoom': {
      if (state.views[action.id]?.fitted) return state
      const zoom = Math.min(Math.max(action.zoom, MIN_ZOOM), MAX_ZOOM)
      return updateView(state, action.id, { zoom, fitted: true })
    }

    case 'pageScrolled': {
      if (state.views[action.id]?.page === action.page) return state
      return updateView(state, action.id, { page: action.page })
    }

    case 'goToPage': {
      const view = state.views[action.id]
      if (!view) return state
      return updateView(state, action.id, {
        page: clampPage(state, action.id, action.page),
        jump: view.jump + 1,
      })
    }

    case 'setSidebarOpen':
      return { ...state, sidebarOpen: action.open }

    case 'toggleSidebar':
      return { ...state, sidebarOpen: !state.sidebarOpen }

    case 'setSidebarTab':
      return { ...state, sidebarTab: action.tab }

    case 'setTool':
      return { ...state, tool: action.tool }

    case 'openSearch':
      return { ...state, search: { ...state.search, open: true } }

    case 'closeSearch':
      return { ...state, search: { open: false, query: '', index: 0 } }

    case 'setSearchQuery':
      return { ...state, search: { ...state.search, query: action.query, index: 0 } }

    case 'setSearchIndex':
      return { ...state, search: { ...state.search, index: action.index } }
  }
}
