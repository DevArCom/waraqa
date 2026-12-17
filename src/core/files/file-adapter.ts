/**
 * Platform boundary for file access.
 *
 * The UI never touches `<input type="file">`, `DataTransfer` or Tauri APIs
 * directly: it asks a FileAdapter. The web build uses the browser File API
 * and downloads; the desktop build uses Tauri (src/desktop/tauri-file-adapter.ts:
 * the native open and save dialogs, native drag and drop, and files opened
 * with the app).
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

export interface SavedFile {
  /** The name it was saved under. */
  name: string
  /** Desktop only: where it was saved. */
  path?: string
}

export interface FileAdapter {
  readonly platform: 'web' | 'desktop'
  /** Show the platform's open dialog. Resolves to [] when the user cancels. */
  pickPdfFiles(): Promise<PdfFileHandle[]>
  /** Listen for files dragged onto the window. Returns a function that stops listening. */
  watchDrops(handlers: DropHandlers): () => void
  /**
   * Listen for files the system asks the app to open: double-clicked,
   * "Open with", or given on the command line. Files that arrived before
   * listening started are delivered first. Never happens on the web.
   */
  watchOpenedFiles(onOpen: (files: PdfFileHandle[]) => void): () => void
  /**
   * Save a new PDF where the user chooses, never over a file without asking:
   * the system's Save dialog on the desktop (starting in the folder of
   * `near`, the file it came from), a download on the web. Resolves to null
   * if the user cancels, which only the desktop can tell.
   */
  saveFile(name: string, bytes: Uint8Array, near?: PdfFileHandle): Promise<SavedFile | null>
}

export function isPdfFileName(name: string): boolean {
  return name.toLowerCase().endsWith('.pdf')
}
