import type { DropHandlers, FileAdapter, PdfFileHandle } from './file-adapter'
import { isPdfFileName } from './file-adapter'

let handleCount = 0

function toHandle(file: File): PdfFileHandle {
  handleCount += 1
  return {
    id: `web-${Date.now().toString(36)}-${handleCount}`,
    name: file.name,
    sizeBytes: file.size,
    read: async () => new Uint8Array(await file.arrayBuffer()),
  }
}

function isPdf(file: File): boolean {
  return file.type === 'application/pdf' || isPdfFileName(file.name)
}

function carriesFiles(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes('Files') ?? false
}

/** FileAdapter backed by the browser File API. Files never leave the device. */
export function createBrowserFileAdapter(): FileAdapter {
  return {
    platform: 'web',

    pickPdfFiles() {
      return new Promise((resolve) => {
        const input = document.createElement('input')
        input.type = 'file'
        input.accept = 'application/pdf,.pdf'
        input.multiple = true
        input.addEventListener(
          'change',
          () => resolve(Array.from(input.files ?? []).filter(isPdf).map(toHandle)),
          { once: true },
        )
        input.addEventListener('cancel', () => resolve([]), { once: true })
        input.click()
      })
    },

    watchDrops({ onDragEnter, onDragLeave, onDrop }: DropHandlers) {
      // dragenter/dragleave fire for every nested element the pointer crosses.
      // Counting depth keeps the drop target from flickering.
      let depth = 0

      const enter = (event: DragEvent) => {
        if (!carriesFiles(event)) return
        event.preventDefault()
        depth += 1
        if (depth === 1) onDragEnter()
      }
      const over = (event: DragEvent) => {
        if (!carriesFiles(event)) return
        event.preventDefault()
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
      }
      const leave = (event: DragEvent) => {
        if (!carriesFiles(event)) return
        depth = Math.max(0, depth - 1)
        if (depth === 0) onDragLeave()
      }
      const drop = (event: DragEvent) => {
        if (!carriesFiles(event)) return
        event.preventDefault()
        depth = 0
        const dropped = Array.from(event.dataTransfer?.files ?? [])
        const pdfs = dropped.filter(isPdf)
        onDrop({ files: pdfs.map(toHandle), rejectedCount: dropped.length - pdfs.length })
      }

      window.addEventListener('dragenter', enter)
      window.addEventListener('dragover', over)
      window.addEventListener('dragleave', leave)
      window.addEventListener('drop', drop)
      return () => {
        window.removeEventListener('dragenter', enter)
        window.removeEventListener('dragover', over)
        window.removeEventListener('dragleave', leave)
        window.removeEventListener('drop', drop)
      }
    },

    watchOpenedFiles() {
      // The system never hands files to a web page.
      return () => {}
    },

    async saveFile(name, bytes) {
      // A download: the browser saves it, or asks where, by its own settings.
      const url = URL.createObjectURL(new Blob([bytes.slice()], { type: 'application/pdf' }))
      const link = document.createElement('a')
      link.href = url
      link.download = name
      link.click()
      // The download has started by then; the bytes can go.
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      return { name }
    },
  }
}
