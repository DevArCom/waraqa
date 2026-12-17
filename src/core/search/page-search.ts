import type { MatchPart, SearchMatch } from '../documents/search'
import type { TextRun } from '../pdf/pdf-engine'
import { isRightToLeftChar, toVisual } from '../text/bidi'
import { groupLines, isRightToLeftLine, visualCharacters, type PlacedRun } from '../text/lines'
import { foldChar, foldQuery } from '../text/normalize'

/*
 * Search inside PDF pages.
 *
 * Each line is rebuilt the way it looks on the page (see text/lines.ts),
 * folded for searching, and the query is converted to display order too,
 * so Arabic words are found whatever order the PDF stores them in.
 */

interface IndexedLine {
  /** Folded text of the line, in left-to-right display order. */
  text: string
  /** For each unit of `text`: the run it came from (-1 for an added space) and its offset there. */
  runs: Int32Array
  offsets: Int32Array
  /** Whether the line reads right to left, which decides the order of its matches. */
  rtl: boolean
}

export interface PageTextIndex {
  lines: IndexedLine[]
}

export interface PreparedQuery {
  /** The folded query in display order, as it can appear inside a right-to-left line… */
  inRtlLine: readonly string[]
  /** …and inside a left-to-right line. */
  inLtrLine: readonly string[]
}

export function prepareQuery(query: string): PreparedQuery | null {
  const folded = foldQuery(query)
  if (!folded) return null
  // Numbers show differently after Arabic letters (35% as %35, 2026-12-17
  // as 17-12-2026), so also look for the query as it shows there: placed
  // after an alef, which ends up last in display order.
  const afterArabic = toVisual(`\u0627${folded}`, true).slice(0, -1)
  return {
    inRtlLine: [...new Set([toVisual(folded, true), afterArabic])],
    inLtrLine: [toVisual(folded, false)],
  }
}

export function indexPageText(runs: readonly TextRun[]): PageTextIndex {
  return { lines: groupLines(runs).map(indexLine) }
}

function indexLine(line: PlacedRun[]): IndexedLine {
  let text = ''
  const runs: number[] = []
  const offsets: number[] = []

  const push = (char: string, run: number, offset: number) => {
    if (char === ' ' && (text === '' || text.endsWith(' '))) return
    text += char
    runs.push(run)
    offsets.push(offset)
  }

  for (const { char, run, offset } of visualCharacters(line)) {
    let folded = foldChar(char)
    // A ligature such as ﻻ folds to two letters in reading order; on the
    // page they read right to left, so store them reversed.
    if (folded.length > 1 && isRightToLeftChar(char)) folded = [...folded].reverse().join('')
    for (const unit of folded) push(unit, run, offset)
  }

  return {
    text: text.trimEnd(),
    runs: Int32Array.from(runs),
    offsets: Int32Array.from(offsets),
    rtl: isRightToLeftLine(line),
  }
}

/** Matches on one page, in reading order: top to bottom, and along each line's direction. */
export function searchPage(index: PageTextIndex, query: PreparedQuery, page: number): SearchMatch[] {
  const matches: SearchMatch[] = []
  index.lines.forEach((line, lineIndex) => {
    // Every form of the query has the same length, so matches are keyed by start.
    const found = new Map<number, number>()
    for (const needle of line.rtl ? query.inRtlLine : query.inLtrLine) {
      for (let at = line.text.indexOf(needle); at !== -1; at = line.text.indexOf(needle, at + needle.length)) {
        if (!found.has(at)) found.set(at, at + needle.length)
      }
    }
    const starts = [...found.keys()].sort((a, b) => (line.rtl ? b - a : a - b))
    for (const start of starts) {
      matches.push({
        page,
        key: `${page}:${lineIndex}:${start}`,
        parts: partsOf(line, start, found.get(start) ?? start),
      })
    }
  })
  return matches
}

/** The ranges of each run that a match on the line covers. */
function partsOf(line: IndexedLine, start: number, end: number): MatchPart[] {
  const ranges = new Map<number, MatchPart>()
  for (let i = start; i < end; i++) {
    const run = line.runs[i]
    if (run < 0) continue
    const offset = line.offsets[i]
    const range = ranges.get(run)
    if (range) {
      range.start = Math.min(range.start, offset)
      range.end = Math.max(range.end, offset + 1)
    } else {
      ranges.set(run, { index: run, start: offset, end: offset + 1 })
    }
  }
  return [...ranges.values()].sort((a, b) => a.index - b.index)
}
