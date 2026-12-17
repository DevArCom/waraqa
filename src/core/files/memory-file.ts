import type { PdfFileHandle } from './file-adapter'

let count = 0

/**
 * A PDF made in the app (merged, extracted or with pages deleted) that
 * exists only in memory until it is saved. `id` keeps an open document's id
 * when its pages are rebuilt.
 */
export function memoryFile(name: string, bytes: Uint8Array, id?: string): PdfFileHandle {
  count += 1
  return {
    id: id ?? `memory-${Date.now().toString(36)}-${count}`,
    name,
    sizeBytes: bytes.byteLength,
    // A copy each time: the PDF engine takes ownership of the bytes it is given.
    read: async () => bytes.slice(),
  }
}
