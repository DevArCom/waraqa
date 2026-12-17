import clsx from 'clsx'
import { FileText, X } from 'lucide-react'
import { useEffect, useRef, type KeyboardEvent } from 'react'
import { useLocale } from '../../i18n/locale-context'
import { formatBytes } from '../../lib/format'
import { useEdits } from '../../state/edits-context'
import { useCloseDocument } from '../../state/useCloseDocument'
import { useViewer } from '../../state/viewer-context'

/** One tab per open document. Arrow keys move between tabs in reading direction. */
export function FileTabs() {
  const { state, actions } = useViewer()
  const edits = useEdits()
  const closeDocument = useCloseDocument()
  const { t, dir, formatNumber } = useLocale()
  const tabRefs = useRef(new Map<string, HTMLButtonElement>())
  const { documents, activeId } = state

  useEffect(() => {
    if (activeId) tabRefs.current.get(activeId)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activeId])

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
    const backward = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
    const last = documents.length - 1
    let next: number
    if (event.key === forward) next = index === last ? 0 : index + 1
    else if (event.key === backward) next = index === 0 ? last : index - 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    else return
    event.preventDefault()
    const id = documents[next].id
    actions.activateDocument(id)
    tabRefs.current.get(id)?.focus()
  }

  return (
    <div
      role="tablist"
      aria-label={t('openDocuments')}
      // The empty part of the tab strip moves the desktop window too.
      data-tauri-drag-region={__DESKTOP__ || undefined}
      className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]"
    >
      {documents.map((doc, index) => {
        const active = doc.id === activeId
        const unsaved = edits.state.documents[doc.id]?.dirty ?? false
        return (
          <div
            key={doc.id}
            className={clsx(
              'group flex h-8 min-w-0 max-w-52 shrink-0 items-center rounded-md transition-colors',
              active
                ? 'bg-paper text-ink shadow-[0_0_0_1px_var(--line)]'
                : 'text-ink-muted hover:bg-desk hover:text-ink',
            )}
          >
            <button
              ref={(el) => {
                if (el) tabRefs.current.set(doc.id, el)
                else tabRefs.current.delete(doc.id)
              }}
              type="button"
              role="tab"
              id={`tab-${doc.id}`}
              aria-selected={active}
              aria-controls="document-view"
              tabIndex={active ? 0 : -1}
              title={[doc.name, formatBytes(doc.sizeBytes, formatNumber), unsaved && t('unsavedChanges')]
                .filter(Boolean)
                .join('\n')}
              onClick={() => actions.activateDocument(doc.id)}
              onMouseDown={(event) => {
                // Middle click closes, as in a browser; stop it from starting autoscroll.
                if (event.button === 1) event.preventDefault()
              }}
              onAuxClick={(event) => {
                if (event.button === 1) void closeDocument(doc.id)
              }}
              onKeyDown={(event) => onTabKeyDown(event, index)}
              className="flex h-full min-w-0 items-center gap-2 rounded-md pe-1 ps-2.5 text-[13px]"
            >
              <FileText
                aria-hidden
                className={clsx('size-3.5 shrink-0', active ? 'text-accent' : 'opacity-70')}
              />
              <span dir="auto" className="truncate">
                {doc.name.replace(/\.pdf$/i, '')}
              </span>
              {unsaved && (
                <span className="size-1.5 shrink-0 rounded-full bg-accent">
                  <span className="sr-only">{t('unsavedChanges')}</span>
                </span>
              )}
            </button>
            <button
              type="button"
              tabIndex={active ? 0 : -1}
              aria-label={t('closeDocument', { name: doc.name })}
              title={t('closeDocument', { name: doc.name })}
              onClick={() => void closeDocument(doc.id)}
              className={clsx(
                'me-1 grid size-5 shrink-0 place-items-center rounded text-ink-muted hover:bg-line hover:text-ink',
                !active && 'opacity-0 focus-visible:opacity-100 group-hover:opacity-100',
              )}
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
