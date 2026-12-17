/**
 * Folding applied to both page text and queries before searching, so a query
 * typed on a keyboard finds text however the PDF encoded it:
 *
 * - NFKC turns Arabic presentation forms (ﻗ ﺔ ﻻ …) and Latin ligatures (ﬁ)
 *   into plain letters.
 * - Arabic diacritics and tatweel are dropped, so "القراءة" finds "القِرَاءَة".
 * - Hamza forms of alef (أ إ آ ٱ) match a bare alef, as most Arabic
 *   search does, since many people type without them.
 * - Case is ignored, and any run of whitespace counts as one space.
 */

const ALEF = 'ا'
const SPACE = /\s/

/** Tatweel, harakat (fatha, damma, kasra, shadda, sukun…), superscript alef and Quranic marks. */
function isDroppedMark(code: number): boolean {
  return (
    code === 0x0640 ||
    (code >= 0x064b && code <= 0x065f) ||
    code === 0x0670 ||
    (code >= 0x06d6 && code <= 0x06ed)
  )
}

/** Alef with hamza above or below, with madda, and alef wasla. */
function isAlefForm(code: number): boolean {
  return code === 0x0622 || code === 0x0623 || code === 0x0625 || code === 0x0671
}

/** Folds one character of page text; the result may be empty or longer. */
export function foldChar(char: string): string {
  if (SPACE.test(char)) return ' '
  let folded = ''
  for (const unit of char.normalize('NFKC')) {
    const code = unit.codePointAt(0) ?? 0
    if (isDroppedMark(code)) continue
    folded += isAlefForm(code) ? ALEF : unit
  }
  return folded.toLowerCase()
}

/** Folds a query, collapsing and trimming whitespace. */
export function foldQuery(query: string): string {
  let folded = ''
  for (const char of query) {
    const next = foldChar(char)
    if (next === ' ' && (folded === '' || folded.endsWith(' '))) continue
    folded += next
  }
  return folded.trimEnd()
}
