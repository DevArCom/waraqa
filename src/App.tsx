import { AppShell } from './components/shell/AppShell'
import { createFileAdapter } from './core/files/create-file-adapter'
import { FileAdapterContext } from './core/files/file-adapter-context'
import { LocaleProvider } from './i18n/LocaleProvider'
import { ViewerProvider } from './state/ViewerProvider'
import { ThemeProvider } from './theme/ThemeProvider'

// One adapter for the app's lifetime: web today, Tauri on the desktop build.
const fileAdapter = createFileAdapter()

export function App() {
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
