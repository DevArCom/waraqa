import { getCurrentWindow } from '@tauri-apps/api/window'

/**
 * Asks `mayClose` before the window closes, from the title bar button,
 * Alt+F4 or the taskbar. Returns the undo.
 *
 * While this listens, Tauri leaves closing to the page: the window is
 * destroyed after the handler unless it prevents that, which needs the
 * core:window:allow-destroy permission.
 */
export function guardWindowClose(mayClose: () => Promise<boolean>): () => void {
  const stop = getCurrentWindow().onCloseRequested(async (event) => {
    if (!(await mayClose())) event.preventDefault()
  })
  return () => {
    void stop.then((unlisten) => unlisten())
  }
}
