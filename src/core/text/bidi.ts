/**
 * A small subset of the Unicode bidirectional algorithm: enough to turn
 * Arabic, Hebrew and mixed text between reading (logical) order and the
 * left-to-right (visual) order in which it sits on a page.
 *
 * It resolves three levels (left-to-right text, right-to-left text, and
 * numbers or Latin inside right-to-left text). It does not handle explicit
 * embeddings or mirrored brackets, which page search can do without.
 */

type CharClass = 'R' | 'L' | 'EN' | 'AN' | 'N'

const ARABIC_DIGIT = /[٠-٩۰-۹]/
const EUROPEAN_DIGIT = /[0-9]/
const RIGHT_TO_LEFT = /[֐-ࣿיִ-﷿ﹰ-﻿]/
const LEFT_TO_RIGHT = /[\p{L}\p{Mc}]/u

function classify(char: string): CharClass {
  if (EUROPEAN_DIGIT.test(char)) return 'EN'
  if (ARABIC_DIGIT.test(char)) return 'AN'
  if (RIGHT_TO_LEFT.test(char)) return 'R'
  if (LEFT_TO_RIGHT.test(char)) return 'L'
  return 'N'
}

export function isRightToLeftChar(char: string): boolean {
  return classify(char) === 'R'
}

/** True when the text's first strong letter is right-to-left. */
export function startsRightToLeft(text: string): boolean {
  for (const char of text) {
    const type = classify(char)
    if (type === 'R') return true
    if (type === 'L') return false
  }
  return false
}

/** Embedding level of each UTF-16 unit of `text`. */
function resolveLevels(text: string, rtl: boolean): number[] {
  const edge: CharClass = rtl ? 'R' : 'L'
  // Per UTF-16 unit, so levels line up with string offsets. Halves of a
  // character outside the BMP classify as neutral, which is close enough.
  const types = Array.from({ length: text.length }, (_, i) => classify(text[i]))

  // W2: digits after right-to-left letters act as Arabic numbers.
  // W7: digits after left-to-right letters act as left-to-right letters.
  let lastStrong = edge
  for (let i = 0; i < types.length; i++) {
    const type = types[i]
    if (type === 'R' || type === 'L') lastStrong = type
    else if (type === 'EN') types[i] = lastStrong === 'R' ? (rtl ? 'EN' : 'AN') : 'L'
  }

  // N1/N2: a run of neutrals takes the direction of the text on both sides
  // when they agree (numbers count as right-to-left), else the paragraph's.
  const side = (type: CharClass | undefined): 'L' | 'R' =>
    type === undefined ? edge : type === 'L' ? 'L' : 'R'
  for (let i = 0; i < types.length; i++) {
    if (types[i] !== 'N') continue
    let end = i
    while (end < types.length && types[end] === 'N') end++
    const before = side(types[i - 1])
    const direction = before === side(types[end]) ? before : edge
    for (let k = i; k < end; k++) types[k] = direction
    i = end - 1
  }

  // I1/I2: implicit levels.
  return types.map((type) => {
    if (!rtl) return type === 'L' ? 0 : type === 'R' ? 1 : 2
    return type === 'R' ? 1 : 2
  })
}

/**
 * Display order of `text` in a paragraph of the given direction:
 * `order[i]` is the offset in `text` of the i-th unit from the left.
 *
 * Reordering is its own inverse here, so the same call also turns
 * left-to-right page order back into reading order.
 */
export function visualOrder(text: string, rtl: boolean): number[] {
  const levels = resolveLevels(text, rtl)
  const order = levels.map((_, i) => i)
  const highest = Math.max(0, ...levels)
  // L2: from the highest level down to 1, reverse every run at or above it.
  for (let level = highest; level >= 1; level--) {
    let i = 0
    while (i < order.length) {
      if (levels[order[i]] < level) {
        i++
        continue
      }
      let end = i
      while (end < order.length && levels[order[end]] >= level) end++
      order.splice(i, end - i, ...order.slice(i, end).reverse())
      i = end
    }
  }
  return keepSurrogatePairs(text, order)
}

/** Reversal must not split a character outside the BMP into its halves. */
function keepSurrogatePairs(text: string, order: number[]): number[] {
  for (let i = 0; i < order.length - 1; i++) {
    const code = text.charCodeAt(order[i])
    if (code >= 0xdc00 && code <= 0xdfff && order[i + 1] === order[i] - 1) {
      ;[order[i], order[i + 1]] = [order[i + 1], order[i]]
      i++
    }
  }
  return order
}

/** `text` rearranged into left-to-right display order. */
export function toVisual(text: string, rtl: boolean): string {
  return visualOrder(text, rtl)
    .map((i) => text[i])
    .join('')
}
