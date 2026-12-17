import clsx from 'clsx'
import type { ReactNode } from 'react'
import type { SearchMatch } from '../../core/documents/search'
import type { PageBlock, PageContent, PdfDocument } from '../../core/documents/types'

interface PageTextProps {
  dir: PdfDocument['dir']
  content: PageContent
  pageNumber: number
  query: string
  activeMatch: SearchMatch | undefined
}

/**
 * Draws a sample page as text. Sizes are in em, and the page's font-size
 * follows the zoom level, so the whole page scales together. Only sample
 * documents use this; real PDFs are drawn by PdfPage.
 */
export function PageText({ dir, content, pageNumber, query, activeMatch }: PageTextProps) {
  const rtl = dir === 'rtl'
  return (
    <div
      dir={dir}
      lang={rtl ? 'ar' : 'en'}
      className={clsx(
        'page-text flex h-full flex-col px-[3.75em] pb-[2.5em] pt-[4.25em] text-ink',
        rtl ? 'font-reading-ar leading-[1.95]' : 'font-reading-en leading-[1.7]',
      )}
    >
      {content.blocks.map((block, index) => (
        <Block key={index} block={block}>
          <Highlighted
            text={block.text}
            query={query}
            isActive={(start) =>
              activeMatch?.page === pageNumber &&
              activeMatch.parts[0]?.index === index &&
              activeMatch.parts[0].start === start
            }
          />
        </Block>
      ))}
      <footer className="mt-auto pt-[1em] text-center font-ui text-[0.7em] tabular-nums text-ink-muted">
        {pageNumber}
      </footer>
    </div>
  )
}

function Block({ block, children }: { block: PageBlock; children: ReactNode }) {
  switch (block.kind) {
    case 'title':
      return <h1 className="mb-[0.3em] text-[2.1em] font-bold leading-[1.3]">{children}</h1>
    case 'lead':
      return <p className="mb-[1.6em] text-[1.1em] text-ink-muted">{children}</p>
    case 'heading':
      return (
        <h2 className="mb-[0.5em] mt-[0.8em] text-[1.4em] font-semibold leading-[1.4] text-accent first:mt-0">
          {children}
        </h2>
      )
    case 'subheading':
      return (
        <h3 className="mb-[0.4em] mt-[0.8em] text-[1.12em] font-semibold leading-[1.5] first:mt-0">
          {children}
        </h3>
      )
    case 'paragraph':
      return <p className="mb-[0.9em] text-justify text-[0.98em] hyphens-auto">{children}</p>
  }
}

interface HighlightedProps {
  text: string
  query: string
  isActive: (start: number) => boolean
}

/** Wraps every match of the query in a <mark>; the active match gets the solid marker. */
function Highlighted({ text, query, isActive }: HighlightedProps) {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return text

  const haystack = text.toLocaleLowerCase()
  const parts: ReactNode[] = []
  let cursor = 0
  let at = haystack.indexOf(needle)
  while (at !== -1) {
    if (at > cursor) parts.push(text.slice(cursor, at))
    const active = isActive(at)
    parts.push(
      <mark
        key={at}
        data-active={active || undefined}
        className={clsx(
          'rounded-[0.15em]',
          active ? 'bg-marker text-on-marker outline-2 outline-marker' : 'bg-marker/40 text-inherit',
        )}
      >
        {text.slice(at, at + needle.length)}
      </mark>,
    )
    cursor = at + needle.length
    at = haystack.indexOf(needle, cursor)
  }
  parts.push(text.slice(cursor))
  return parts
}
