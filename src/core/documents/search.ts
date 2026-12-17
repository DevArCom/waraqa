import type { PdfDocument } from './types'

export interface SearchMatch {
  /** 1-based page number. */
  page: number
  /** Index of the text block (sample pages) or text run (PDF pages) on that page. */
  block: number
  /** Character offset inside the block text. */
  start: number
}

/** Case-insensitive search across the sample text of every page. */
export function findMatches(document: PdfDocument, query: string): SearchMatch[] {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return []

  const matches: SearchMatch[] = []
  document.pages.forEach((page, pageIndex) => {
    page.content?.blocks.forEach((block, blockIndex) => {
      const haystack = block.text.toLocaleLowerCase()
      let from = haystack.indexOf(needle)
      while (from !== -1) {
        matches.push({ page: pageIndex + 1, block: blockIndex, start: from })
        from = haystack.indexOf(needle, from + needle.length)
      }
    })
  })
  return matches
}
