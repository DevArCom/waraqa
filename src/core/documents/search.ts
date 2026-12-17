import type { PdfDocument } from './types'

/** A stretch of text inside one text block (sample pages) or text run (PDF pages). */
export interface MatchPart {
  index: number
  start: number
  end: number
}

export interface SearchMatch {
  /** 1-based page number. */
  page: number
  /** Unique within the document. */
  key: string
  /** The text the match covers; several parts when it spans runs. */
  parts: MatchPart[]
}

/** Case-insensitive search across the text of the sample pages. */
export function findSampleMatches(document: PdfDocument, query: string): SearchMatch[] {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return []

  const matches: SearchMatch[] = []
  document.pages.forEach((page, pageIndex) => {
    page.content?.blocks.forEach((block, blockIndex) => {
      const haystack = block.text.toLocaleLowerCase()
      let from = haystack.indexOf(needle)
      while (from !== -1) {
        matches.push({
          page: pageIndex + 1,
          key: `${pageIndex + 1}:${blockIndex}:${from}`,
          parts: [{ index: blockIndex, start: from, end: from + needle.length }],
        })
        from = haystack.indexOf(needle, from + needle.length)
      }
    })
  })
  return matches
}
