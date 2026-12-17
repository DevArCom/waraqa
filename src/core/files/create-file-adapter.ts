import { createBrowserFileAdapter } from './browser-file-adapter'
import type { FileAdapter } from './file-adapter'

/**
 * Pick the FileAdapter for the platform the app is running on.
 *
 * Only the web adapter exists for now. When the Tauri shell is added, detect
 * it here (`'__TAURI_INTERNALS__' in window`) and return a Tauri adapter built
 * on the dialog and fs plugins. Nothing in the UI needs to change.
 */
export function createFileAdapter(): FileAdapter {
  return createBrowserFileAdapter()
}
