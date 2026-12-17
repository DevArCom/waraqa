import { invoke } from '@tauri-apps/api/core'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { open } from '@tauri-apps/plugin-dialog'
import { readFile, stat } from '@tauri-apps/plugin-fs'
import type { DropHandlers, FileAdapter, PdfFileHandle } from '../core/files/file-adapter'
import { isPdfFileName } from '../core/files/file-adapter'

/*
 * FileAdapter for the desktop app. The page can read only the files the
 * user chose: the open dialog and a drop on the window add exactly those
 * files to the fs plugin's scope, and the shell does the same for files
 * opened with the app (src-tauri/src/lib.rs). Nothing else on disk is
 * readable.
 *
 * The page can't write files at all. Saving hands the bytes to the shell's
 * save_pdf command, which shows the system's Save dialog and writes only the
 * file the user picks there. (The fs plugin's write permission would have
 * made every opened file writable too: its scope doesn't tell reading from
 * writing.)
 */

/** Sent by the shell when files opened with the app are waiting. */
const FILES_OPENED = 'files-opened'

let handleCount = 0

function fileName(path: string): string {
  return path.split(/[\\/]/).pop() || path
}

/** Handles for the readable PDFs among `paths`, in order. */
async function toHandles(paths: string[]): Promise<PdfFileHandle[]> {
  const results = await Promise.allSettled(
    paths.filter(isPdfFileName).map(async (path): Promise<PdfFileHandle> => {
      const info = await stat(path)
      if (!info.isFile) throw new Error(`Not a file: ${path}`)
      handleCount += 1
      return {
        id: `desktop-${Date.now().toString(36)}-${handleCount}`,
        name: fileName(path),
        sizeBytes: info.size,
        path,
        read: () => readFile(path),
      }
    }),
  )
  return results.flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
}

/**
 * Subscribes once `listen` resolves; the returned function stops listening
 * whether it is called before or after that.
 */
function subscribe(start: () => Promise<UnlistenFn>, onReady?: () => void): () => void {
  let stopped = false
  let unlisten: UnlistenFn | null = null
  void start().then((stop) => {
    if (stopped) return stop()
    unlisten = stop
    onReady?.()
  })
  return () => {
    stopped = true
    unlisten?.()
  }
}

export function createTauriFileAdapter(): FileAdapter {
  return {
    platform: 'desktop',

    async pickPdfFiles() {
      const selected = await open({
        multiple: true,
        directory: false,
        filters: [{ name: 'PDF', extensions: ['pdf'] }],
      })
      return selected ? toHandles(selected) : []
    },

    watchDrops({ onDragEnter, onDragLeave, onDrop }: DropHandlers) {
      // Native drag and drop: the system reports file paths, which the
      // browser's own drop events can't see in the desktop window.
      let dragging = false
      return subscribe(() =>
        getCurrentWebview().onDragDropEvent(({ payload }) => {
          if (payload.type === 'enter') {
            dragging = payload.paths.length > 0
            if (dragging) onDragEnter()
          } else if (payload.type === 'leave') {
            if (dragging) onDragLeave()
            dragging = false
          } else if (payload.type === 'drop') {
            dragging = false
            const { paths } = payload
            void toHandles(paths).then((files) => onDrop({ files, rejectedCount: paths.length - files.length }))
          }
        }),
      )
    },

    async saveFile(name, bytes, near) {
      const headers: Record<string, string> = { 'x-file-name': encodeURIComponent(name) }
      if (near?.path) headers['x-near-path'] = encodeURIComponent(near.path)
      const path = await invoke<string | null>('save_pdf', bytes, { headers })
      return path ? { name: fileName(path), path } : null
    },

    watchOpenedFiles(onOpen) {
      let live = true
      const take = async () => {
        const paths = await invoke<string[]>('take_opened_files')
        if (!live || paths.length === 0) return
        const files = await toHandles(paths)
        if (live && files.length > 0) onOpen(files)
      }
      // Take what is already waiting only once listening, so nothing sent
      // in between is missed.
      const stop = subscribe(
        () => listen(FILES_OPENED, () => void take()),
        () => void take(),
      )
      return () => {
        live = false
        stop()
      }
    },
  }
}
