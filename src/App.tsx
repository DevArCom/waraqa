import { useEffect } from 'react'
import { AppShell } from './components/shell/AppShell'
import { ConfirmProvider } from './components/ui/ConfirmProvider'
import type { FileAdapter } from './core/files/file-adapter'
import { FileAdapterContext } from './core/files/file-adapter-context'
import { LocaleProvider } from './i18n/LocaleProvider'
import { isDesktopShell } from './lib/platform'
import { EditsProvider } from './state/EditsProvider'
import { ViewerProvider } from './state/ViewerProvider'
import { ThemeProvider } from './theme/ThemeProvider'

/** `fileAdapter` lives as long as the app: the browser's, or Tauri's on the desktop. */
export function App({ fileAdapter }: { fileAdapter: FileAdapter }) {
  useEffect(() => {
    if (!__DESKTOP__ || !isDesktopShell()) return
    // The desktop window starts hidden; show it once the first frame is painted.
    requestAnimationFrame(() => {
      void import('./desktop/window').then(({ showWindow }) => showWindow())
    })
  }, [])

  return (
    <ThemeProvider>
      <LocaleProvider>
        <FileAdapterContext value={fileAdapter}>
          <ViewerProvider>
            <EditsProvider>
              <ConfirmProvider>
                <AppShell />
              </ConfirmProvider>
            </EditsProvider>
          </ViewerProvider>
        </FileAdapterContext>
      </LocaleProvider>
    </ThemeProvider>
  )
}
