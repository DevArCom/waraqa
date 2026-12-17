import type { PdfFileHandle } from './file-adapter'

let count = 0

/**
 * A PDF held in memory: made in the app (merged, extracted, pages deleted),
 * or the bytes a document was saved from. `id` keeps an open document's id;
 * `path` keeps a desktop file's place, where the next Save As starts.
 */
export function memoryFile(
  name: string,
  bytes: Uint8Array,
  { id, path }: { id?: string; path?: string } = {},
): PdfFileHandle {
  count += 1
  return {
    id: id ?? `memory-${Date.now().toString(36)}-${count}`,
    name,
    sizeBytes: bytes.byteLength,
    path,
    // A copy each time: the PDF engine takes ownership of the bytes it is given.
    read: async () => bytes.slice(),
  }
}
