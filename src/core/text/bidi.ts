/**
 * A small subset of the Unicode bidirectional algorithm: enough to turn
 * Arabic, Hebrew and mixed text between reading (logical) order and the
 * left-to-right (visual) order in which it sits on a page.
 *
 * It resolves three levels (left-to-right text, right-to-left text, and
 * numbers or Latin inside right-to-left text), including the rules that keep
 * numbers whole (2.5, 17/12/2026, 35%), and mirrors brackets in
 * right-to-left text. It does not handle explicit embeddings.
 */

type CharClass = 'R' | 'AL' | 'L' | 'EN' | 'AN' | 'ES' | 'CS' | 'ET' | 'N'

const EUROPEAN_DIGIT = /[0-9\u06F0-\u06F9]/
const ARABIC_NUMBER = /[\u0660-\u0669\u066B\u066C]/
/** Signs that join European numbers: 2026-12-17. */
const EUROPEAN_SEPARATOR = /[+\-\u2212]/
/** Separators inside any number: 2.5, 1,000, 17/12, 10:30. */
const COMMON_SEPARATOR = /[,./:\u00A0\u060C]/
/** Currency, percent and degree signs, which go with the number they touch. */
const EUROPEAN_TERMINATOR = /[#$%\u00A2-\u00A5\u00B0\u00B1\u066A\u2030\u2031\u20A0-\u20CF]/
/** Arabic punctuation that takes the direction of the text around it. */
const ARABIC_NEUTRAL = /[\u061B\u061F\u066D]/
const HEBREW = /[\u0590-\u05FF\u07C0-\u085F\uFB1D-\uFB4F]/
const ARABIC = /[\u0600-\u07BF\u0860-\u08FF\uFB50-\uFDFF\uFE70-\uFEFE]/
const LEFT_TO_RIGHT = /[\p{L}\p{Mc}]/u

function classify(char: string): CharClass {
  if (EUROPEAN_DIGIT.test(char)) return 'EN'
  if (ARABIC_NUMBER.test(char)) return 'AN'
  if (EUROPEAN_SEPARATOR.test(char)) return 'ES'
  if (COMMON_SEPARATOR.test(char)) return 'CS'
  if (EUROPEAN_TERMINATOR.test(char)) return 'ET'
  if (ARABIC_NEUTRAL.test(char)) return 'N'
  if (HEBREW.test(char)) return 'R'
  if (ARABIC.test(char)) return 'AL'
  if (LEFT_TO_RIGHT.test(char)) return 'L'
  return 'N'
}

export function isRightToLeftChar(char: string): boolean {
  const type = classify(char)
  return type === 'R' || type === 'AL'
}

/** True when the text's first strong letter is right-to-left. */
export function startsRightToLeft(text: string): boolean {
  for (const char of text) {
    const type = classify(char)
    if (type === 'R' || type === 'AL') return true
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
  const count = types.length

  // W2: digits after Arabic letters are Arabic numbers. W3: Arabic letters
  // are right-to-left.
  let lastStrong: CharClass = edge
  for (let i = 0; i < count; i++) {
    const type = types[i]
    if (type === 'R' || type === 'L' || type === 'AL') lastStrong = type
    else if (type === 'EN' && lastStrong === 'AL') types[i] = 'AN'
  }
  for (let i = 0; i < count; i++) if (types[i] === 'AL') types[i] = 'R'

  // W4: a single separator between two numbers of the same kind joins them;
  // a plus or minus sign only joins European numbers.
  for (let i = 1; i < count - 1; i++) {
    const before = types[i - 1]
    if (before !== types[i + 1]) continue
    if (types[i] === 'ES' && before === 'EN') types[i] = 'EN'
    else if (types[i] === 'CS' && (before === 'EN' || before === 'AN')) types[i] = before
  }

  // W5: currency and percent signs next to a European number join it.
  for (let i = 0; i < count; i++) {
    if (types[i] !== 'ET') continue
    let end = i
    while (end < count && types[end] === 'ET') end++
    if (types[i - 1] === 'EN' || types[end] === 'EN') types.fill('EN', i, end)
    i = end - 1
  }

  // W6: other separators and signs are neutral. W7: European digits after
  // left-to-right letters are left-to-right.
  lastStrong = edge
  for (let i = 0; i < count; i++) {
    const type = types[i]
    if (type === 'ES' || type === 'CS' || type === 'ET') types[i] = 'N'
    else if (type === 'R' || type === 'L') lastStrong = type
    else if (type === 'EN' && lastStrong === 'L') types[i] = 'L'
  }

  // N1/N2: a run of neutrals takes the direction of the text on both sides
  // when they agree (numbers count as right-to-left), else the paragraph's.
  const side = (type: CharClass | undefined): 'L' | 'R' =>
    type === undefined ? edge : type === 'L' ? 'L' : 'R'
  for (let i = 0; i < count; i++) {
    if (types[i] !== 'N') continue
    let end = i
    while (end < count && types[end] === 'N') end++
    const before = side(types[i - 1])
    const direction = before === side(types[end]) ? before : edge
    types.fill(direction, i, end)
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
 * Reordering is (almost always) its own inverse, so the same call also
 * turns left-to-right page order back into reading order. The exceptions
 * are inherently ambiguous: on the page, "الحجم 500 MB" and "الحجم MB 500"
 * look the same, and Latin followed by a number is read as one phrase.
 */
export function visualOrder(text: string, rtl: boolean): number[] {
  return reorder(text, resolveLevels(text, rtl))
}

function reorder(text: string, levels: readonly number[]): number[] {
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

const MIRRORED: Record<string, string> = {
  '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{',
  '<': '>', '>': '<', '«': '»', '»': '«', '‹': '›', '›': '‹',
}

/**
 * `text` rearranged into left-to-right display order. Brackets inside
 * right-to-left text are swapped for their mirror image (L4), the way they
 * are drawn: the "(" that opens Arabic text looks like ")".
 */
export function toVisual(text: string, rtl: boolean): string {
  const levels = resolveLevels(text, rtl)
  return reorder(text, levels)
    .map((i) => (levels[i] % 2 === 1 ? (MIRRORED[text[i]] ?? text[i]) : text[i]))
    .join('')
}
