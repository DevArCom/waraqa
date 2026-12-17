import { FileText } from 'lucide-react'
import { useCallback, useEffect, useEffectEvent, useState } from 'react'
import { documentFromFile } from '../../core/documents/from-file'
import { sampleDocuments } from '../../core/documents/sample-documents'
import type { PdfFileHandle } from '../../core/files/file-adapter'
import { useFileAdapter } from '../../core/files/file-adapter-context'
import { useLocale } from '../../i18n/locale-context'
import { useDocumentLoader } from '../../state/useDocumentLoader'
import { useSaveDocument } from '../../state/useSaveDocument'
import { useUnsavedGuard } from '../../state/useUnsavedGuard'
import { useActiveDocument, useViewer } from '../../state/viewer-context'
import { EmptyState } from '../empty-state/EmptyState'
import { Sidebar } from '../sidebar/Sidebar'
import { Toolbar } from '../toolbar/Toolbar'
import { DocumentViewer } from '../viewer/DocumentViewer'
import { PageFilters } from '../../theme/PageFilters'
import { SEARCH_INPUT_ID } from '../viewer/FloatingTools'

export function AppShell() {
  const { state, actions } = useViewer()
  const adapter = useFileAdapter()
  const { t } = useLocale()
  const active = useActiveDocument()
  const [dragging, setDragging] = useState(false)
  // An object, so the same message shown twice runs its full time again.
  const [notice, setNotice] = useState<{ text: string } | null>(null)
  const { unlock } = useDocumentLoader()
  const { save, savingId } = useSaveDocument()
  useUnsavedGuard()

  const openFiles = useCallback(
    (files: PdfFileHandle[]) => {
      if (files.length > 0) actions.openDocuments(files.map(documentFromFile))
    },
    [actions],
  )

  const openFromDialog = useCallback(async () => {
    openFiles(await adapter.pickPdfFiles())
  }, [adapter, openFiles])

  const openSamples = useCallback(() => actions.openDocuments(sampleDocuments), [actions])

  const canSave = active?.document.source.kind === 'file' && active.document.status.state === 'ready'
  const saveActive = async () => {
    if (!active || !canSave || savingId) return
    const result = await save(active.document)
    if (result?.status === 'saved') setNotice({ text: t('savedAs', { name: result.name }) })
    else if (result?.status === 'failed') setNotice({ text: t('saveFailed') })
  }
  const onSaveShortcut = useEffectEvent(() => {
    void saveActive()
    return canSave
  })

  const onlyPdfMessage = t('onlyPdf')
  useEffect(
    () =>
      adapter.watchDrops({
        onDragEnter: () => setDragging(true),
        onDragLeave: () => setDragging(false),
        onDrop: ({ files, rejectedCount }) => {
          setDragging(false)
          openFiles(files)
          if (files.length === 0 && rejectedCount > 0) setNotice({ text: onlyPdfMessage })
        },
      }),
    [adapter, openFiles, onlyPdfMessage],
  )

  // Files opened with the app: double-clicked, "Open with", or on the command line.
  useEffect(() => adapter.watchOpenedFiles(openFiles), [adapter, openFiles])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  // Keyboard shortcuts: Ctrl/⌘ + O open, S save as, F search, +/− zoom, 0 reset zoom.
  // Only a ready document can be searched or zoomed.
  const activeId = active?.document.status.state === 'ready' ? active.document.id : null
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 'o') {
        event.preventDefault()
        void openFromDialog()
        return
      }
      if (key === 's') {
        // Only a PDF file can be saved; otherwise the browser does as it would.
        if (onSaveShortcut()) event.preventDefault()
        return
      }
      if (!activeId) return
      if (key === 'f') {
        event.preventDefault()
        const input = document.getElementById(SEARCH_INPUT_ID) as HTMLInputElement | null
        if (input) {
          input.focus()
          input.select()
        } else {
          actions.openSearch()
        }
      } else if (key === '=' || key === '+') {
        event.preventDefault()
        actions.zoomIn(activeId)
      } else if (key === '-') {
        event.preventDefault()
        actions.zoomOut(activeId)
      } else if (key === '0') {
        event.preventDefault()
        actions.setZoom(activeId, 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeId, actions, openFromDialog])

  return (
    <div
      className="flex h-full flex-col"
      data-tool={active?.document.source.kind === 'file' ? state.tool : 'none'}
    >
      <PageFilters />
      <Toolbar onOpen={openFromDialog} onSave={() => void saveActive()} saving={savingId !== null} />

      <div className="relative flex min-h-0 flex-1">
        {active ? (
          <>
            {active.document.status.state === 'ready' && (
              <Sidebar document={active.document} view={active.view} />
            )}
            <DocumentViewer
              key={`${active.document.id}:${active.document.revision ?? 0}`}
              document={active.document}
              view={active.view}
              onUnlock={unlock}
            />
            {dragging && <DropOverlay label={t('dropToOpen')} />}
          </>
        ) : (
          <EmptyState dragging={dragging} onOpen={openFromDialog} onOpenSamples={openSamples} />
        )}
      </div>

      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4"
      >
        {notice && (
          <p className="rounded-lg bg-ink px-4 py-2 text-sm text-paper shadow-lg">{notice.text}</p>
        )}
      </div>
    </div>
  )
}

/** Covers the workspace while a file is dragged over a window that already has documents open. */
function DropOverlay({ label }: { label: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-40 bg-desk/80 p-6 backdrop-blur-[2px]"
    >
      <div className="grid size-full place-items-center rounded-2xl border-2 border-dashed border-accent">
        <p className="flex items-center gap-3 text-lg font-medium text-accent">
          <FileText aria-hidden className="size-6" />
          {label}
        </p>
      </div>
    </div>
  )
}
