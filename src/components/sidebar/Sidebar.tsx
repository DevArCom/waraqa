import clsx from 'clsx'
import { Highlighter, LayoutGrid, ListTree, type LucideIcon } from 'lucide-react'
import { useRef } from 'react'
import type { PdfDocument } from '../../core/documents/types'
import { useLocale } from '../../i18n/locale-context'
import type { MessageKey } from '../../i18n/messages'
import { useViewer } from '../../state/viewer-context'
import type { DocumentView, SidebarTab } from '../../state/viewer-state'
import { AnnotationsPanel } from './AnnotationsPanel'
import { OutlinePanel } from './OutlinePanel'
import { ThumbnailList } from './ThumbnailList'

const TABS: Array<{ id: SidebarTab; label: MessageKey; icon: LucideIcon }> = [
  { id: 'thumbnails', label: 'pages', icon: LayoutGrid },
  { id: 'outline', label: 'contents', icon: ListTree },
  { id: 'notes', label: 'notes', icon: Highlighter },
]

interface SidebarProps {
  document: PdfDocument
  view: DocumentView
}

/**
 * Sits on the inline-start side (right in Arabic, left in English).
 * On narrow screens it overlays the page instead of pushing it.
 */
export function Sidebar({ document, view }: SidebarProps) {
  const { state, actions } = useViewer()
  const { t, dir } = useLocale()
  const tabRefs = useRef(new Map<SidebarTab, HTMLButtonElement>())
  const panelRef = useRef<HTMLDivElement>(null)
  const open = state.sidebarOpen

  const selectTab = (tab: SidebarTab, focus = false) => {
    actions.setSidebarTab(tab)
    if (focus) tabRefs.current.get(tab)?.focus()
  }

  return (
    <>
      {open && (
        <div
          aria-hidden
          onClick={() => actions.setSidebarOpen(false)}
          className="absolute inset-0 z-20 bg-ink/20 md:hidden"
        />
      )}
      <aside
        id="sidebar"
        aria-label={t('sidebar')}
        inert={!open}
        className={clsx(
          'z-30 flex shrink-0 overflow-hidden bg-chrome transition-[width] duration-200 ease-out',
          'max-md:absolute max-md:inset-y-0 max-md:start-0',
          open ? 'w-64 border-e border-line max-md:shadow-xl' : 'w-0',
        )}
      >
        <div className="flex w-64 shrink-0 flex-col">
          <div
            role="tablist"
            aria-label={t('sidebarViews')}
            className="m-2 grid grid-cols-3 gap-1 rounded-lg bg-desk p-1"
          >
            {TABS.map(({ id, label, icon: Icon }, index) => {
              const selected = state.sidebarTab === id
              return (
                <button
                  key={id}
                  ref={(el) => {
                    if (el) tabRefs.current.set(id, el)
                  }}
                  type="button"
                  role="tab"
                  id={`sidebar-tab-${id}`}
                  aria-selected={selected}
                  aria-controls="sidebar-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => selectTab(id)}
                  onKeyDown={(event) => {
                    // Arrows move in reading direction and wrap; Home and End go to the ends.
                    const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
                    const backward = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
                    let next: number
                    if (event.key === forward) next = (index + 1) % TABS.length
                    else if (event.key === backward) next = (index - 1 + TABS.length) % TABS.length
                    else if (event.key === 'Home') next = 0
                    else if (event.key === 'End') next = TABS.length - 1
                    else return
                    event.preventDefault()
                    selectTab(TABS[next].id, true)
                  }}
                  className={clsx(
                    'flex h-12 flex-col items-center justify-center gap-1 rounded-md text-[12px] font-medium leading-none transition-colors',
                    selected ? 'bg-paper text-ink shadow-sm' : 'text-ink-muted hover:text-ink',
                  )}
                >
                  <Icon aria-hidden className="size-4" />
                  {t(label)}
                </button>
              )
            })}
          </div>

          <div
            ref={panelRef}
            role="tabpanel"
            id="sidebar-panel"
            aria-labelledby={`sidebar-tab-${state.sidebarTab}`}
            className="min-h-0 flex-1 overflow-y-auto"
          >
            {state.sidebarTab === 'thumbnails' && (
              <ThumbnailList
                key={document.revision ?? 0}
                document={document}
                currentPage={view.page}
                scrollRoot={panelRef}
              />
            )}
            {state.sidebarTab === 'outline' && <OutlinePanel document={document} currentPage={view.page} />}
            {state.sidebarTab === 'notes' && <AnnotationsPanel document={document} />}
          </div>
        </div>
      </aside>
    </>
  )
}
