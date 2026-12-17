/*
 * Page ranges as people type them: "1-3, 5, 8-". Arabic-Indic digits, the
 * Arabic comma and the usual dashes are accepted too, so "١-٣، ٥" works.
 */

export type PageRangeError = 'empty' | 'invalid' | 'outOfRange'

export type PageRangeResult = { pages: number[] } | { error: PageRangeError }

const DIGITS = /[٠-٩۰-۹]/g

function westernDigits(text: string): string {
  return text.replace(DIGITS, (digit) => String((digit.codePointAt(0)! - 0x0660) % (0x06f0 - 0x0660)))
}

/**
 * The pages a range text names, 1-based, ascending and without repeats.
 * "8-" runs to the last page and "-3" from the first; "5-3" means 3 to 5.
 */
export function parsePageRanges(input: string, pageCount: number): PageRangeResult {
  const text = westernDigits(input).replace(/[‐-―−]/g, '-')
  const parts = text.split(/[\s,،;]+/).filter(Boolean)
  if (parts.length === 0) return { error: 'empty' }

  const pages = new Set<number>()
  for (const part of parts) {
    const match = /^(\d*)-(\d*)$/.exec(part) ?? /^(\d+)$/.exec(part)
    if (!match) return { error: 'invalid' }
    let first: number
    let last: number
    if (match.length === 2) {
      first = last = Number(match[1])
    } else {
      if (!match[1] && !match[2]) return { error: 'invalid' }
      first = match[1] ? Number(match[1]) : 1
      last = match[2] ? Number(match[2]) : pageCount
    }
    if (first > last) [first, last] = [last, first]
    if (first < 1 || last > pageCount) return { error: 'outOfRange' }
    for (let page = first; page <= last; page++) pages.add(page)
  }
  return { pages: [...pages].sort((a, b) => a - b) }
}

/** Pages as short ranges for a file name: [1, 2, 3, 5] → "1-3,5". */
export function formatPageRanges(pages: readonly number[]): string {
  const ranges: string[] = []
  for (let i = 0; i < pages.length; i++) {
    const start = pages[i]
    while (i + 1 < pages.length && pages[i + 1] === pages[i] + 1) i++
    ranges.push(start === pages[i] ? String(start) : `${start}-${pages[i]}`)
  }
  return ranges.join(',')
}
