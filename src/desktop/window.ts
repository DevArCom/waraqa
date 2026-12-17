import { getCurrentWindow } from '@tauri-apps/api/window'

/** Shows the window, which starts hidden so it never paints before the page does. */
export function showWindow(): Promise<void> {
  return getCurrentWindow().show()
}
