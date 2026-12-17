/**
 * Platform boundary for file access.
 *
 * The UI never touches `<input type="file">`, `DataTransfer` or Tauri APIs
 * directly: it asks a FileAdapter. The web build uses the browser File API
 * implementation; the desktop build will plug in a Tauri implementation
 * (dialog + fs plugins, native drag-drop events) behind this same interface.
 */

/** A PDF the user chose, not yet read into memory. */
export interface PdfFileHandle {
  /** Unique for this session; doubles as the document id. */
  readonly id: string
  readonly name: string
  readonly sizeBytes: number
  /** Absolute path on desktop, so the file can be reopened later. Absent on the web. */
  readonly path?: string
  /** Read the whole file. Called only when a renderer needs the bytes. */
  read(): Promise<Uint8Array>
}

export interface DropResult {
  files: PdfFileHandle[]
  /** How many dropped items were not PDFs. */
  rejectedCount: number
}

export interface DropHandlers {
  onDragEnter(): void
  onDragLeave(): void
  /** Ends the drag as well; no separate onDragLeave follows. */
  onDrop(result: DropResult): void
}

export interface FileAdapter {
  readonly platform: 'web' | 'desktop'
  /** Show the platform's open dialog. Resolves to [] when the user cancels. */
  pickPdfFiles(): Promise<PdfFileHandle[]>
  /** Listen for files dragged onto the window. Returns a function that stops listening. */
  watchDrops(handlers: DropHandlers): () => void
}

export function isPdfFileName(name: string): boolean {
  return name.toLowerCase().endsWith('.pdf')
}
