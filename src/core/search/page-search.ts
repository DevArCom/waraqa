import type { MatchPart, SearchMatch } from '../documents/search'
import type { TextRun } from '../pdf/pdf-engine'
import { isRightToLeftChar, toVisual, visualOrder } from '../text/bidi'
import { foldChar, foldQuery } from '../text/normalize'

/*
 * Search inside PDF pages.
 *
 * PDFs don't store text in reading order. Arabic in particular is often
 * written glyph by glyph in the order it sits on the page (left to right),
 * and the engine can only put short runs back into reading order, so a
 * page's runs mix both orders. Searching the runs as they come would miss
 * most Arabic words.
 *
 * Instead each line is rebuilt the way it looks: runs are grouped into
 * lines by their baseline, laid out left to right by position, and each
 * run is turned back into display order. The query is converted to display
 * order too, and matched against that. This works the same whether a PDF
 * stores text in visual order (Chrome, Google Docs) or reading order (Word).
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
  /** The folded query in display order, inside a right-to-left line… */
  inRtlLine: string
  /** …and inside a left-to-right line. */
  inLtrLine: string
}

export function prepareQuery(query: string): PreparedQuery | null {
  const folded = foldQuery(query)
  if (!folded) return null
  return { inRtlLine: toVisual(folded, true), inLtrLine: toVisual(folded, false) }
}

interface PlacedRun {
  run: TextRun
  index: number
}

export function indexPageText(runs: readonly TextRun[]): PageTextIndex {
  const placed = runs
    .map((run, index) => ({ run, index }))
    .filter(({ run }) => run.text.length > 0)
    .sort((a, b) => b.run.y - a.run.y || a.run.x - b.run.x)

  // Group runs whose baselines are within half a line height of each other.
  const lines: PlacedRun[][] = []
  let current: PlacedRun[] = []
  let baseline = 0
  let tolerance = 0
  for (const item of placed) {
    if (current.length > 0 && Math.abs(item.run.y - baseline) <= tolerance) {
      current.push(item)
      continue
    }
    if (current.length > 0) lines.push(current)
    current = [item]
    baseline = item.run.y
    tolerance = Math.max(1, item.run.height * 0.5)
  }
  if (current.length > 0) lines.push(current)

  return { lines: lines.map(buildLine) }
}

function buildLine(items: PlacedRun[]): IndexedLine {
  items.sort((a, b) => a.run.x - b.run.x)
  let text = ''
  const runs: number[] = []
  const offsets: number[] = []
  let rightToLeft = 0
  let leftToRight = 0
  let previousEnd = Number.NEGATIVE_INFINITY

  const push = (char: string, run: number, offset: number) => {
    if (char === ' ' && (text === '' || text.endsWith(' '))) return
    text += char
    runs.push(run)
    offsets.push(offset)
  }

  for (const { run, index } of items) {
    // Some PDFs leave the gap between words without a space character.
    const gap = run.x - previousEnd
    if (gap > run.height * 0.25 && !/^\s/.test(run.text)) push(' ', -1, 0)
    previousEnd = run.x + run.width

    for (const offset of visualOrder(run.text, run.dir === 'rtl')) {
      const char = run.text[offset]
      const rtl = isRightToLeftChar(char)
      if (rtl) rightToLeft++
      else if (/\p{L}/u.test(char)) leftToRight++
      let folded = foldChar(char)
      // A ligature such as ﻻ folds to two letters in reading order; on the
      // page they read right to left, so store them reversed.
      if (rtl && folded.length > 1) folded = [...folded].reverse().join('')
      for (const unit of folded) push(unit, index, offset)
    }
  }

  return {
    text: text.trimEnd(),
    runs: Int32Array.from(runs),
    offsets: Int32Array.from(offsets),
    rtl: rightToLeft > leftToRight,
  }
}

/** Matches on one page, in reading order: top to bottom, and along each line's direction. */
export function searchPage(index: PageTextIndex, query: PreparedQuery, page: number): SearchMatch[] {
  const matches: SearchMatch[] = []
  index.lines.forEach((line, lineIndex) => {
    const needle = line.rtl ? query.inRtlLine : query.inLtrLine
    const starts: number[] = []
    for (let at = line.text.indexOf(needle); at !== -1; at = line.text.indexOf(needle, at + needle.length)) {
      starts.push(at)
    }
    if (line.rtl) starts.reverse()
    for (const start of starts) {
      matches.push({
        page,
        key: `${page}:${lineIndex}:${start}`,
        parts: partsOf(line, start, start + needle.length),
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
