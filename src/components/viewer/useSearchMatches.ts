import { useEffect, useMemo, useState } from 'react'
import { findSampleMatches, type SearchMatch } from '../../core/documents/search'
import type { PdfDocument } from '../../core/documents/types'
import type { OpenedPdf } from '../../core/pdf/pdf-engine'
import { getOpenedPdf } from '../../core/pdf/pdf-session'
import { indexPageText, prepareQuery, searchPage, type PageTextIndex } from '../../core/search/page-search'

/** Line indexes per open PDF, built the first time each page is searched. */
const pageIndexes = new WeakMap<OpenedPdf, Map<number, Promise<PageTextIndex>>>()

function pageIndex(pdf: OpenedPdf, page: number): Promise<PageTextIndex> {
  let pages = pageIndexes.get(pdf)
  if (!pages) {
    pages = new Map()
    pageIndexes.set(pdf, pages)
  }
  let index = pages.get(page)
  if (!index) {
    index = pdf.getPageText(page).then(indexPageText)
    pages.set(page, index)
  }
  return index
}

interface PdfSearchResult {
  request: string
  matches: SearchMatch[]
  done: boolean
}

/** How often partial results are shown while a long PDF is searched. */
const PUBLISH_INTERVAL_MS = 120

/**
 * Every match of `query` in the document, in reading order.
 * PDFs are searched page by page in the background; `searching` stays true
 * until the last page is done, and matches found so far show meanwhile.
 */
export function useSearchMatches(document: PdfDocument, query: string) {
  const isPdf = document.source.kind === 'file'
  const ready = document.status.state === 'ready'
  const prepared = useMemo(() => (isPdf ? prepareQuery(query) : null), [isPdf, query])
  const request = `${document.id}\n${query}`
  const [result, setResult] = useState<PdfSearchResult>({ request: '', matches: [], done: true })

  const sampleMatches = useMemo(
    () => (isPdf ? [] : findSampleMatches(document, query)),
    [isPdf, document, query],
  )

  useEffect(() => {
    const pdf = ready && prepared ? getOpenedPdf(document.id) : undefined
    if (!pdf || !prepared) return
    let cancelled = false

    void (async () => {
      const found: SearchMatch[] = []
      let published = performance.now()
      for (let page = 1; page <= pdf.pageCount; page++) {
        try {
          found.push(...searchPage(await pageIndex(pdf, page), prepared, page))
        } catch (error) {
          console.error(`Text of page ${page} could not be searched`, error)
        }
        if (cancelled) return
        if (performance.now() - published > PUBLISH_INTERVAL_MS) {
          published = performance.now()
          setResult({ request, matches: found.slice(), done: false })
        }
      }
      setResult({ request, matches: found, done: true })
    })()

    return () => {
      cancelled = true
    }
  }, [document.id, ready, prepared, request])

  if (!isPdf) return { matches: sampleMatches, searching: false }
  if (!prepared) return { matches: [] as SearchMatch[], searching: false }
  if (result.request !== request) return { matches: [] as SearchMatch[], searching: true }
  return { matches: result.matches, searching: !result.done }
}
