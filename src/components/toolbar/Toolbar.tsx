import { FolderOpen, Moon, PanelLeftClose, PanelLeftOpen, Sun } from 'lucide-react'
import { useLocale } from '../../i18n/locale-context'
import { useActiveDocument, useViewer } from '../../state/viewer-context'
import { useTheme } from '../../theme/theme-context'
import { DarkPagesMenu } from './DarkPagesMenu'
import { WaraqaMark } from '../brand/WaraqaMark'
import { IconButton, ToolbarSeparator } from '../ui/IconButton'
import { FileTabs } from './FileTabs'
import { PageNavigator } from './PageNavigator'
import { ZoomControls } from './ZoomControls'

export function Toolbar({ onOpen }: { onOpen: () => void }) {
  const { state, actions } = useViewer()
  const { t, locale, toggleLocale } = useLocale()
  const { theme, toggleTheme } = useTheme()
  const active = useActiveDocument()

  return (
    // data-tauri-drag-region lets this bar move the window once the desktop
    // build hides the native title bar; browsers ignore it.
    <header
      data-tauri-drag-region
      className="flex h-12 shrink-0 items-center gap-1 border-b border-line bg-chrome px-2"
    >
      {active && (
        <IconButton
          label={state.sidebarOpen ? t('hideSidebar') : t('showSidebar')}
          aria-expanded={state.sidebarOpen}
          aria-controls="sidebar"
          disabled={active.document.status.state !== 'ready'}
          onClick={actions.toggleSidebar}
        >
          {state.sidebarOpen ? (
            <PanelLeftClose aria-hidden className="rtl:-scale-x-100" />
          ) : (
            <PanelLeftOpen aria-hidden className="rtl:-scale-x-100" />
          )}
        </IconButton>
      )}

      <div className="hidden items-center gap-2 pe-1 ps-1 sm:flex">
        <WaraqaMark className="size-6" />
        <span className="hidden text-[15px] font-semibold tracking-tight lg:inline">{t('appName')}</span>
      </div>

      <button
        type="button"
        onClick={onOpen}
        title={t('openPdf')}
        className="inline-flex h-8 shrink-0 items-center gap-2 rounded-md bg-accent-soft pe-3 ps-2.5 text-[13px] font-medium text-accent transition-colors hover:bg-accent hover:text-on-accent"
      >
        <FolderOpen aria-hidden className="size-4" />
        <span className="hidden md:inline">{t('openPdf')}</span>
        <span className="sr-only md:hidden">{t('openPdf')}</span>
      </button>

      <ToolbarSeparator />
      <FileTabs />

      {active?.document.status.state === 'ready' && (
        <>
          <ZoomControls documentId={active.document.id} zoom={active.view.zoom} />
          <ToolbarSeparator />
          <PageNavigator
            documentId={active.document.id}
            page={active.view.page}
            pageCount={active.document.pages.length}
          />
          <ToolbarSeparator />
        </>
      )}

      <button
        type="button"
        onClick={toggleLocale}
        aria-label={t('switchLanguage')}
        title={t('switchLanguage')}
        lang={locale === 'ar' ? 'en' : 'ar'}
        className="grid h-8 min-w-8 shrink-0 place-items-center rounded-md px-1.5 text-[13px] font-semibold text-ink-muted transition-colors hover:bg-desk hover:text-ink"
      >
        {t('languageShort')}
      </button>
      {theme === 'dark' && <DarkPagesMenu />}
      <IconButton label={theme === 'dark' ? t('lightMode') : t('darkMode')} onClick={toggleTheme}>
        {theme === 'dark' ? <Sun aria-hidden /> : <Moon aria-hidden />}
      </IconButton>
    </header>
  )
}
