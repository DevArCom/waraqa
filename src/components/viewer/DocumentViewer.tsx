import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef } from 'react'
import type { SearchMatch } from '../../core/documents/search'
import { PX_PER_POINT, type PdfDocument } from '../../core/documents/types'
import { useLocale } from '../../i18n/locale-context'
import { useViewer } from '../../state/viewer-context'
import type { DocumentView } from '../../state/viewer-state'
import { DocumentStatusView } from './DocumentStatusView'
import { FloatingTools } from './FloatingTools'
import { PageText } from './PageView'
import { PdfPage } from './PdfPage'
import { useSearchMatches } from './useSearchMatches'

const VISIBILITY_STEPS = Array.from({ length: 11 }, (_, i) => i / 10)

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
  const scale = PX_PER_POINT * view.zoom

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
        <div className="flex w-max min-w-full flex-col items-center gap-6 px-6 pb-28 pt-8">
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
            </article>
          ))}
        </div>
      </main>
      <FloatingTools matchCount={matches.length} searching={searching} />
    </div>
  )
}
