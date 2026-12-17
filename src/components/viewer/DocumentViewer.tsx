import { lazy, Suspense, useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { SearchMatch } from '../../core/documents/search'
import { PX_PER_POINT, type PdfDocument } from '../../core/documents/types'
import {
  noteIconSize,
  pdfPointToView,
  pdfRectToView,
  unionViewRects,
  viewRectToPdf,
  type Matrix,
  type ViewRect,
} from '../../core/edits/geometry'
import { newAnnotationId, type Annotation, type Highlight, type Note, type Signature, type SignatureImage } from '../../core/edits/types'
import { useLocale } from '../../i18n/locale-context'
import { useDocumentEdits, useEdits } from '../../state/edits-context'
import { useViewer } from '../../state/viewer-context'
import type { DocumentView } from '../../state/viewer-state'
import { SignatureFrame } from '../signature/SignatureFrame'
import { AnnotationOverlay } from './AnnotationOverlay'
import { DocumentStatusView } from './DocumentStatusView'
import { FloatingTools } from './FloatingTools'
import { NotePopover } from './NotePopover'
import { PageText } from './PageView'
import { PdfPage } from './PdfPage'
import { useAnnotationPointer } from './useAnnotationPointer'
import { useSearchMatches } from './useSearchMatches'

const VISIBILITY_STEPS = Array.from({ length: 11 }, (_, i) => i / 10)

// Loaded the first time a signature is added.
const SignatureDialog = lazy(() =>
  import('../signature/SignatureDialog').then((module) => ({ default: module.SignatureDialog })),
)

interface DocumentViewerProps {
  document: PdfDocument
  view: DocumentView
  /** Tries to open a password-protected document with the password given. */
  onUnlock: (id: string, password: string) => void
}

export function DocumentViewer({ document, view, onUnlock }: DocumentViewerProps) {
  const { state, actions } = useViewer()
  const { t, formatNumber } = useLocale()
  const scrollRef = useRef<HTMLElement>(null)
  const pageRefs = useRef<Array<HTMLElement | null>>([])
  const { search } = state
  const ready = document.status.state === 'ready'
  const scale = PX_PER_POINT * view.zoom
  const contentRef = useRef<HTMLDivElement>(null)

  // Highlights and notes: only on real PDFs, not the sample documents.
  const editable = document.source.kind === 'file'
  const { state: editsState, actions: edits } = useEdits()
  const { annotations } = useDocumentEdits(document.id)
  const annotationsByPage = useMemo(() => {
    const byPage = new Map<number, Annotation[]>()
    for (const annotation of annotations) {
      const list = byPage.get(annotation.page)
      if (list) list.push(annotation)
      else byPage.set(annotation.page, [annotation])
    }
    return byPage
  }, [annotations])

  // The highlight or note being edited; a new note is dropped if left empty.
  const [editor, setEditor] = useState<{ id: string; isNew: boolean } | null>(null)
  const editing = editor
    ? annotations.find((a): a is Highlight | Note => a.id === editor.id && a.kind !== 'signature')
    : undefined
  const openEditor = useCallback((annotation: Highlight | Note, isNew = false) => {
    setEditor({ id: annotation.id, isNew })
  }, [])
  const closeEditor = useCallback(() => {
    if (editor?.isNew && editing?.kind === 'note' && !editing.note.trim()) edits.remove(document.id, editing.id)
    setEditor(null)
  }, [editor, editing, edits, document.id])

  // Signatures: the dialog that makes one, and the one selected on the page.
  const [signing, setSigning] = useState(false)
  const [selectedSignature, setSelectedSignature] = useState<string | null>(null)
  const deselectSignature = useCallback(() => setSelectedSignature(null), [])

  const placeSignature = (image: SignatureImage) => {
    const pageNumber = view.page
    const page = document.pages[pageNumber - 1]
    if (!page?.transform) return
    // 180 points wide at most (a little over 6 cm), centred low on the page.
    let width = Math.min(180, page.width * 0.4)
    let height = (width * image.height) / image.width
    if (height > page.height * 0.25) {
      height = page.height * 0.25
      width = (height * image.width) / image.height
    }
    const rect = viewRectToPdf(
      { left: (page.width - width) / 2, top: page.height * 0.72 - height / 2, width, height },
      page.transform,
      1,
    )
    const now = Date.now()
    const signature: Signature = {
      kind: 'signature',
      id: newAnnotationId(),
      page: pageNumber,
      rect,
      image,
      created: now,
      modified: now,
    }
    edits.add(document.id, [signature])
    setSelectedSignature(signature.id)
    setSigning(false)
    // Show it clear of the floating tools, and give it the keyboard, ready to be moved.
    requestAnimationFrame(() => {
      const element = scrollRef.current?.querySelector<HTMLElement>(`[data-annotation-id="${signature.id}"]`)
      element?.scrollIntoView({ block: 'center', inline: 'nearest' })
      element?.focus({ preventScroll: true })
    })
  }

  useAnnotationPointer(scrollRef, {
    enabled: editable && ready,
    document,
    scale,
    tool: state.tool,
    color: editsState.color,
    annotations,
    editing: editor !== null,
    onCreate: (list) => edits.add(document.id, list),
    onOpen: openEditor,
  })

  // The list of notes asked to show one: scroll to it, flash it, open it.
  const [flashId, setFlashId] = useState<string | null>(null)
  const showAnnotation = useEffectEvent((documentId: string, id: string) => {
    const target = annotations.find((a) => a.id === id)
    if (documentId !== document.id || !target) return
    scrollRef.current
      ?.querySelector(`[data-annotation-id="${CSS.escape(id)}"]`)
      ?.scrollIntoView({ block: 'center', inline: 'nearest' })
    setFlashId(id)
    if (target.kind !== 'signature') setEditor({ id, isNew: false })
  })
  useEffect(() => edits.onFocus((documentId, id) => showAnnotation(documentId, id)), [edits])
  useEffect(() => {
    if (!flashId) return
    const timer = setTimeout(() => setFlashId(null), 1300)
    return () => clearTimeout(timer)
  }, [flashId])

  const { matches, searching } = useSearchMatches(document, search.open ? search.query : '')
  const activeMatch = search.open ? matches[search.index] : undefined
  const matchesByPage = useMemo(() => {
    const byPage = new Map<number, SearchMatch[]>()
    for (const match of matches) {
      const list = byPage.get(match.page)
      if (list) list.push(match)
      else byPage.set(match.page, [match])
    }
    return byPage
  }, [matches])

  // Report the page that fills most of the viewport while the reader scrolls.
  useEffect(() => {
    const root = scrollRef.current
    if (!root || !ready) return
    const visibleHeight = new Map<number, number>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const page = Number((entry.target as HTMLElement).dataset.page)
          visibleHeight.set(page, entry.isIntersecting ? entry.intersectionRect.height : 0)
        }
        let best = 0
        let bestHeight = 0
        for (const [page, height] of visibleHeight) {
          if (height > bestHeight) {
            best = page
            bestHeight = height
          }
        }
        if (best) actions.pageScrolled(document.id, best)
      },
      { root, threshold: VISIBILITY_STEPS },
    )
    for (const element of pageRefs.current) if (element) observer.observe(element)
    return () => observer.disconnect()
  }, [document.id, document.pages.length, ready, actions])

  // The first time a document is shown, shrink it if its first page is wider
  // than the workspace. Larger windows keep 100%.
  const fitOnFirstView = useEffectEvent(() => {
    const root = scrollRef.current
    const first = document.pages[0]
    if (!root || !first || view.fitted) return
    const available = root.clientWidth - 48 // px-6 on both sides
    const natural = first.width * PX_PER_POINT
    actions.fitInitialZoom(document.id, Math.min(1, Math.floor((available / natural) * 100) / 100))
  })
  useLayoutEffect(() => {
    if (ready) fitOnFirstView()
  }, [ready])

  // Move to the current page when navigation asks for it, when the zoom
  // changes, and on mount (which restores the position when switching tabs).
  const scrollToCurrentPage = useEffectEvent(() => {
    pageRefs.current[view.page - 1]?.scrollIntoView({ block: 'start' })
  })
  useLayoutEffect(() => {
    scrollToCurrentPage()
  }, [view.jump, view.zoom, ready])

  // Bring the active search match into view. A PDF page that hasn't drawn its
  // text yet is scrolled to first; it centres the match once its text is ready.
  const activeKey = activeMatch?.key ?? ''
  const activePage = activeMatch?.page ?? 0
  useEffect(() => {
    if (!activeKey) return
    const mark = scrollRef.current?.querySelector('mark[data-active]')
    if (mark) mark.scrollIntoView({ block: 'center' })
    else pageRefs.current[activePage - 1]?.scrollIntoView({ block: 'center' })
  }, [activeKey, activePage])

  if (!ready) {
    return (
      <main id="document-view" aria-labelledby={`tab-${document.id}`} className="flex min-w-0 flex-1">
        <DocumentStatusView document={document} onUnlock={onUnlock} />
      </main>
    )
  }

  const total = document.pages.length
  const editingTransform = editing ? document.pages[editing.page - 1]?.transform : undefined

  return (
    <div className="relative flex min-w-0 flex-1 flex-col">
      <main
        ref={scrollRef}
        id="document-view"
        aria-labelledby={`tab-${document.id}`}
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-auto outline-none"
      >
        {/* w-max + min-w-full: centred when the pages fit, scrollable when zoomed wider. */}
        <div ref={contentRef} className="relative flex w-max min-w-full flex-col items-center gap-6 px-6 pb-28 pt-8">
          {document.pages.map((page, index) => (
            <article
              key={index}
              ref={(element) => {
                pageRefs.current[index] = element
              }}
              data-page={index + 1}
              aria-label={t('pageLabel', { page: formatNumber(index + 1), total: formatNumber(total) })}
              style={{
                width: Math.round(page.width * scale),
                height: Math.round(page.height * scale),
                fontSize: 16 * view.zoom,
              }}
              className="page-surface relative shrink-0 scroll-mt-6 overflow-hidden rounded-[2px] bg-paper shadow-page"
            >
              {page.content ? (
                <PageText
                  dir={document.dir}
                  content={page.content}
                  pageNumber={index + 1}
                  query={search.open ? search.query : ''}
                  activeMatch={activeMatch}
                />
              ) : (
                <PdfPage
                  documentId={document.id}
                  pageNumber={index + 1}
                  scale={scale}
                  scrollRoot={scrollRef}
                  matches={matchesByPage.get(index + 1)}
                  activeMatchKey={activeMatch?.page === index + 1 ? activeMatch.key : undefined}
                />
              )}
              {editable && page.transform && (
                <AnnotationOverlay
                  annotations={annotationsByPage.get(index + 1) ?? NO_ANNOTATIONS}
                  transform={page.transform}
                  scale={scale}
                  flashId={flashId}
                  onOpen={openEditor}
                />
              )}
              {editable && page.transform && (
                <div className="pointer-events-none absolute inset-0 z-[3]">
                  {(annotationsByPage.get(index + 1) ?? NO_ANNOTATIONS)
                    .filter((a): a is Signature => a.kind === 'signature')
                    .map((signature) => (
                      <SignatureFrame
                        key={signature.id}
                        signature={signature}
                        transform={page.transform!}
                        scale={scale}
                        pageWidth={Math.round(page.width * scale)}
                        pageHeight={Math.round(page.height * scale)}
                        selected={selectedSignature === signature.id}
                        flash={flashId === signature.id}
                        onSelect={() => setSelectedSignature(signature.id)}
                        onDeselect={deselectSignature}
                        onChange={(rect) => edits.setRect(document.id, signature.id, rect)}
                        onDelete={() => {
                          edits.remove(document.id, signature.id)
                          setSelectedSignature(null)
                        }}
                      />
                    ))}
                </div>
              )}
            </article>
          ))}
          {editing && editingTransform && (
            <NotePopover
              key={editing.id}
              documentId={document.id}
              annotation={editing}
              box={annotationBox(editing, editingTransform, scale)}
              container={contentRef}
              onClose={closeEditor}
            />
          )}
        </div>
      </main>
      <FloatingTools
        matchCount={matches.length}
        searching={searching}
        editable={editable}
        onAddSignature={() => setSigning(true)}
      />
      {signing && (
        <Suspense>
          <SignatureDialog page={view.page} onPlace={placeSignature} onClose={() => setSigning(false)} />
        </Suspense>
      )}
    </div>
  )
}

const NO_ANNOTATIONS: readonly Annotation[] = []

/** Where a highlight or note sits on its page, in CSS pixels. */
function annotationBox(annotation: Highlight | Note, transform: Matrix, scale: number): ViewRect {
  if (annotation.kind === 'note') {
    const size = noteIconSize(scale)
    return { ...pdfPointToView(annotation.point, transform, scale), width: size, height: size }
  }
  return unionViewRects(annotation.rects.map((rect) => pdfRectToView(rect, transform, scale)))
}
