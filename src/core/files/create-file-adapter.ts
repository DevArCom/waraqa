import { isDesktopShell } from '../../lib/platform'
import { createBrowserFileAdapter } from './browser-file-adapter'
import type { FileAdapter } from './file-adapter'

/**
 * The FileAdapter for the platform the app runs on: Tauri inside the
 * desktop shell, the browser File API everywhere else. The Tauri adapter is
 * loaded on demand, and only the desktop build contains it (`__DESKTOP__`).
 */
export async function createFileAdapter(): Promise<FileAdapter> {
  if (__DESKTOP__ && isDesktopShell()) {
    const { createTauriFileAdapter } = await import('../../desktop/tauri-file-adapter')
    return createTauriFileAdapter()
  }
  return createBrowserFileAdapter()
}
