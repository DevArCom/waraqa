import type { TextRun } from '../pdf/pdf-engine'
import { isRightToLeftChar, toVisual, visualOrder } from './bidi'

/*
 * Rebuilding lines of text the way they look on the page.
 *
 * PDFs rarely store text in reading order. Arabic in particular is often
 * written glyph by glyph in the order it sits on the page (left to right),
 * and the engine can only put short runs back into reading order, so a
 * page's runs mix both orders. Search and copy both work from lines rebuilt
 * by position instead: runs grouped by baseline, laid out left to right, each
 * run turned back into display order. This works the same whether a PDF
 * stores text visually (Chrome, Google Docs) or logically (Word).
 */

export interface PlacedRun {
  run: TextRun
  /** Position of the run in the page's run list. */
  index: number
}

/**
 * Splits a page's runs into lines, each laid out left to right.
 *
 * Runs keep the PDF's own order, which follows its blocks and columns; a
 * new line starts wherever the baseline moves by more than half the text
 * height. So two columns side by side stay two separate lines.
 */
export function groupLines(runs: readonly TextRun[]): PlacedRun[][] {
  const lines: PlacedRun[][] = []
  let current: PlacedRun[] = []
  let baseline = 0
  let tolerance = 0
  runs.forEach((run, index) => {
    if (!run.text) return
    if (current.length > 0 && Math.abs(run.y - baseline) <= tolerance) {
      current.push({ run, index })
      return
    }
    if (current.length > 0) lines.push(current)
    current = [{ run, index }]
    baseline = run.y
    tolerance = Math.max(1, run.height * 0.5)
  })
  if (current.length > 0) lines.push(current)
  return lines.map(layOutLine)
}

const COMBINING_MARKS = /^\p{M}+$/u

/**
 * Orders a line's runs left to right. PDFs that place glyphs one by one
 * draw a mark such as a shadda as its own zero-width run above its letter,
 * so marks are attached to the letter under them instead of sorted by
 * position: just left of an Arabic letter, which is where it falls once
 * the line is read right to left, and just right of a Latin one.
 */
function layOutLine(line: PlacedRun[]): PlacedRun[] {
  const marks = line.filter(({ run }) => COMBINING_MARKS.test(run.text))
  const ordered = line
    .filter(({ run }) => !COMBINING_MARKS.test(run.text))
    .sort((a, b) => a.run.x - b.run.x)
  for (const mark of marks) {
    const center = mark.run.x + mark.run.width / 2
    let base = -1
    let distance = Number.POSITIVE_INFINITY
    ordered.forEach(({ run }, i) => {
      const d = Math.max(run.x - center, center - (run.x + run.width), 0)
      if (d < distance) [base, distance] = [i, d]
    })
    if (base < 0) {
      ordered.push(mark)
      continue
    }
    const rightToLeft = [...ordered[base].run.text].some(isRightToLeftChar)
    ordered.splice(rightToLeft ? base : base + 1, 0, mark)
  }
  return ordered
}

export interface LineChar {
  char: string
  /** The run the character belongs to, or -1 for a space added at a gap. */
  run: number
  /** Offset of the character in its run's text. */
  offset: number
}

/**
 * The characters of a line from left to right, as they appear on the page.
 * Some PDFs leave the gap between words without a space character, so a
 * space is added wherever two runs are visibly apart.
 */
export function* visualCharacters(line: readonly PlacedRun[]): Generator<LineChar> {
  let previousEnd = Number.NEGATIVE_INFINITY
  for (const { run, index } of line) {
    if (!COMBINING_MARKS.test(run.text)) {
      const gap = run.x - previousEnd
      if (Number.isFinite(gap) && gap > run.height * 0.25 && !/^\s/.test(run.text)) {
        yield { char: ' ', run: -1, offset: 0 }
      }
      previousEnd = Math.max(previousEnd, run.x + run.width)
    }
    for (const offset of visualOrder(run.text, run.dir === 'rtl')) {
      yield { char: run.text[offset], run: index, offset }
    }
  }
}

/** A line reads right to left when most of its letters do. */
export function isRightToLeftLine(line: readonly PlacedRun[]): boolean {
  let rightToLeft = 0
  let leftToRight = 0
  for (const { run } of line) {
    for (const char of run.text) {
      if (isRightToLeftChar(char)) rightToLeft++
      else if (/\p{L}/u.test(char)) leftToRight++
    }
  }
  return rightToLeft > leftToRight
}

/** Part of a run's text, as [start, end) offsets. */
export type RunSelection = readonly [number, number] | null

/**
 * The selected text of a page in reading order, one line per line.
 * `selection[i]` is the selected part of run `i`, or null.
 */
export function readingText(runs: readonly TextRun[], selection: readonly RunSelection[]): string {
  const lines: string[] = []
  for (const line of groupLines(runs)) {
    if (!line.some(({ index }) => selection[index])) continue
    let visual = ''
    for (const { char, run, offset } of visualCharacters(line)) {
      if (run < 0) {
        if (visual && !visual.endsWith(' ')) visual += ' '
        continue
      }
      const part = selection[run]
      if (part && offset >= part[0] && offset < part[1]) visual += char
    }
    // Reordering is its own inverse, so display order goes back to reading order.
    const text = toVisual(visual, isRightToLeftLine(line)).trim()
    if (text) lines.push(text)
  }
  return lines.join('\n')
}
