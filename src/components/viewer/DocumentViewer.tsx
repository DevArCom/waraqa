import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef } from 'react'
import { findMatches } from '../../core/documents/search'
import type { PdfDocument } from '../../core/documents/types'
import { useLocale } from '../../i18n/locale-context'
import { useViewer } from '../../state/viewer-context'
import type { DocumentView } from '../../state/viewer-state'
import { FloatingTools } from './FloatingTools'
import { PageText, PendingPage } from './PageView'

/** CSS pixels per PDF point (96 dpi screen / 72 points per inch). */
const PX_PER_POINT = 96 / 72
const VISIBILITY_STEPS = Array.from({ length: 11 }, (_, i) => i / 10)

interface DocumentViewerProps {
  document: PdfDocument
  view: DocumentView
}

export function DocumentViewer({ document, view }: DocumentViewerProps) {
  const { state, actions } = useViewer()
  const { t, formatNumber } = useLocale()
  const scrollRef = useRef<HTMLElement>(null)
  const pageRefs = useRef<Array<HTMLElement | null>>([])
  const { search } = state

  const matches = useMemo(() => findMatches(document, search.query), [document, search.query])
  const activeMatch = search.open ? matches[search.index] : undefined

  // Report the page that fills most of the viewport while the reader scrolls.
  useEffect(() => {
    const root = scrollRef.current
    if (!root) return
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
  }, [document.id, document.pages.length, actions])

  // The first time a document is shown, shrink it if the page is wider than
  // the workspace. Larger windows keep 100%.
  const fitOnFirstView = useEffectEvent(() => {
    const root = scrollRef.current
    if (!root || view.fitted) return
    const available = root.clientWidth - 48 // px-6 on both sides
    const natural = document.pageSize.width * PX_PER_POINT
    actions.fitInitialZoom(document.id, Math.min(1, Math.floor((available / natural) * 100) / 100))
  })
  useLayoutEffect(() => {
    fitOnFirstView()
  }, [])

  // Move to the current page when navigation asks for it, when the zoom
  // changes, and on mount (which restores the position when switching tabs).
  const scrollToCurrentPage = useEffectEvent(() => {
    pageRefs.current[view.page - 1]?.scrollIntoView({ block: 'start' })
  })
  useLayoutEffect(() => {
    scrollToCurrentPage()
  }, [view.jump, view.zoom])

  // Bring the active search match into view.
  const activeKey = activeMatch ? `${activeMatch.page}:${activeMatch.block}:${activeMatch.start}` : ''
  useEffect(() => {
    if (!activeKey) return
    scrollRef.current?.querySelector('mark[data-active]')?.scrollIntoView({ block: 'center' })
  }, [activeKey])

  const width = Math.round(document.pageSize.width * PX_PER_POINT * view.zoom)
  const height = Math.round(document.pageSize.height * PX_PER_POINT * view.zoom)
  const total = document.pages.length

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
              style={{ width, height, fontSize: 16 * view.zoom }}
              className="relative shrink-0 scroll-mt-6 overflow-hidden rounded-[2px] bg-paper shadow-page"
            >
              {document.awaitingRenderer ? (
                <PendingPage document={document} />
              ) : (
                <PageText
                  document={document}
                  page={page}
                  pageNumber={index + 1}
                  query={search.open ? search.query : ''}
                  activeMatch={activeMatch}
                />
              )}
            </article>
          ))}
        </div>
      </main>
      <FloatingTools matchCount={matches.length} />
    </div>
  )
}
