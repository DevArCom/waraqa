import clsx from 'clsx'
import { FileText } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { PageBlock, PageContent, PdfDocument } from '../../core/documents/types'
import { useLocale } from '../../i18n/locale-context'
import { useViewer } from '../../state/viewer-context'

interface ThumbnailListProps {
  document: PdfDocument
  currentPage: number
}

export function ThumbnailList({ document, currentPage }: ThumbnailListProps) {
  const { actions } = useViewer()
  const { t, formatNumber } = useLocale()
  const currentRef = useRef<HTMLButtonElement>(null)

  // Keep the current page's thumbnail in view while the reader scrolls.
  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'nearest' })
  }, [currentPage])

  return (
    <ol className="flex flex-col items-center gap-5 px-4 pb-6 pt-2">
      {document.pages.map((page, index) => {
        const number = index + 1
        const current = number === currentPage
        return (
          <li key={number}>
            <button
              ref={current ? currentRef : undefined}
              type="button"
              onClick={() => actions.goToPage(document.id, number)}
              aria-label={t('goToPage', { page: formatNumber(number) })}
              aria-current={current ? 'page' : undefined}
              className="group flex flex-col items-center gap-2 rounded-sm outline-offset-4"
            >
              <PageThumbnail document={document} page={page} current={current} />
              <span
                className={clsx(
                  'text-xs tabular-nums',
                  current ? 'font-semibold text-accent' : 'text-ink-muted',
                )}
              >
                {formatNumber(number)}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

interface PageThumbnailProps {
  document: PdfDocument
  page: PageContent
  current: boolean
}

/**
 * A miniature sketch of the page's layout. The renderer stage swaps this for a
 * real bitmap of the page.
 */
function PageThumbnail({ document, page, current }: PageThumbnailProps) {
  const { width, height } = document.pageSize
  return (
    <div
      dir={document.dir}
      style={{ aspectRatio: `${width} / ${height}` }}
      className={clsx(
        'flex w-[120px] flex-col gap-[5px] overflow-hidden rounded-[2px] bg-paper px-3 pb-3 pt-4 shadow-page transition-shadow',
        current
          ? 'ring-2 ring-accent ring-offset-2 ring-offset-chrome'
          : 'group-hover:ring-1 group-hover:ring-line',
      )}
    >
      {document.awaitingRenderer ? (
        <FileText aria-hidden className="m-auto size-6 text-ink-muted opacity-50" />
      ) : (
        page.blocks.map((block, index) => <ThumbnailBlock key={index} block={block} />)
      )}
    </div>
  )
}

function ThumbnailBlock({ block }: { block: PageBlock }) {
  switch (block.kind) {
    case 'title':
      return <span className="mb-0.5 block h-1.5 w-4/5 shrink-0 rounded-full bg-ink/70" />
    case 'lead':
      return <span className="mb-1 block h-[3px] w-3/5 shrink-0 rounded-full bg-ink/30" />
    case 'heading':
      return <span className="mt-1 block h-1 w-1/2 shrink-0 rounded-full bg-accent/70" />
    case 'subheading':
      return <span className="mt-1 block h-1 w-2/5 shrink-0 rounded-full bg-accent/50" />
    case 'paragraph': {
      const lines = Math.min(Math.max(Math.ceil(block.text.length / 48), 2), 5)
      return (
        <span className="flex shrink-0 flex-col gap-[3px]">
          {Array.from({ length: lines }, (_, line) => (
            <span
              key={line}
              className={clsx(
                'block h-[3px] rounded-full bg-ink/15',
                line === lines - 1 ? 'w-3/5' : 'w-full',
              )}
            />
          ))}
        </span>
      )
    }
  }
}
