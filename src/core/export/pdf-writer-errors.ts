/*
 * What pdf-writer.ts needs to share with the UI, apart from it: importing
 * these must not pull pdf-lib into the code that loads first.
 */

export interface PdfSource {
  bytes: Uint8Array
  /** The password the bytes open with, if they are encrypted. */
  password?: string
}

/** A source that couldn't be used, by its position in the list given. */
export class PdfSourceError extends Error {
  readonly index: number
  readonly reason: 'needsPassword' | 'invalid'

  constructor(index: number, reason: 'needsPassword' | 'invalid') {
    super(`PDF ${index + 1}: ${reason}`)
    this.name = 'PdfSourceError'
    this.index = index
    this.reason = reason
  }
}
