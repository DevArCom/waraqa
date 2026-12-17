import { AppShell } from './components/shell/AppShell'
import type { FileAdapter } from './core/files/file-adapter'
import { FileAdapterContext } from './core/files/file-adapter-context'
import { LocaleProvider } from './i18n/LocaleProvider'
import { ViewerProvider } from './state/ViewerProvider'
import { ThemeProvider } from './theme/ThemeProvider'

/** `fileAdapter` lives as long as the app: the browser's, or Tauri's on the desktop. */
export function App({ fileAdapter }: { fileAdapter: FileAdapter }) {
  return (
    <ThemeProvider>
      <LocaleProvider>
        <FileAdapterContext value={fileAdapter}>
          <ViewerProvider>
            <AppShell />
          </ViewerProvider>
        </FileAdapterContext>
      </LocaleProvider>
    </ThemeProvider>
  )
}
