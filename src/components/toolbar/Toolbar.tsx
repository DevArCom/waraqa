import clsx from 'clsx'
import { Download, FileStack, FolderOpen, Moon, PanelLeftClose, PanelLeftOpen, Save, Sun } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { useLocale } from '../../i18n/locale-context'
import { isDesktopShell } from '../../lib/platform'
import { useActiveDocument, useViewer } from '../../state/viewer-context'
import { useTheme } from '../../theme/theme-context'
import { DarkPagesMenu } from './DarkPagesMenu'
import { WaraqaMark } from '../brand/WaraqaMark'
import { IconButton, ToolbarSeparator } from '../ui/IconButton'
import { FileTabs } from './FileTabs'
import { PageNavigator } from './PageNavigator'
import { ZoomControls } from './ZoomControls'

// Window buttons exist only in the desktop build, and not on macOS, which
// keeps its own traffic lights over the toolbar.
const WindowControls =
  __DESKTOP__ && __DESKTOP_PLATFORM__ !== 'darwin' ? lazy(() => import('../../desktop/WindowControls')) : null

// Loaded the first time pages are organized.
const PagesDialog = lazy(() => import('../pages/PagesDialog').then((module) => ({ default: module.PagesDialog })))

interface ToolbarProps {
  onOpen: () => void
  /** Save the active document as a new PDF. */
  onSave: () => void
  saving: boolean
}

// The desktop app saves through the system's Save dialog; the web downloads.
const SaveIcon = __DESKTOP__ ? Save : Download

export function Toolbar({ onOpen, onSave, saving }: ToolbarProps) {
  const { state, actions } = useViewer()
  const { t, locale, toggleLocale } = useLocale()
  const { theme, toggleTheme } = useTheme()
  const active = useActiveDocument()
  const [organizing, setOrganizing] = useState(false)
  const activeFile = active?.document.source.kind === 'file' ? active.document.source.file : null

  return (
    // In the desktop app this bar is the title bar: dragging its empty parts
    // (marked data-tauri-drag-region) moves the window, and a double click
    // maximises it. Buttons and tabs inside still take clicks. The web build
    // leaves the attribute out.
    <header
      data-tauri-drag-region={__DESKTOP__ || undefined}
      className={clsx(
        'flex h-12 shrink-0 items-center gap-1 border-b border-line bg-chrome px-2',
        // macOS draws its window buttons at the top left in every language.
        __DESKTOP_PLATFORM__ === 'darwin' && 'pl-[78px]',
      )}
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

      <div data-tauri-drag-region={__DESKTOP__ || undefined} className="hidden items-center gap-2 pe-1 ps-1 sm:flex [&>*]:pointer-events-none">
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
          <IconButton
            label={activeFile ? t('organizePages') : t('toolNeedsFile', { tool: t('organizePages') })}
            disabled={!activeFile}
            aria-haspopup="dialog"
            onClick={() => setOrganizing(true)}
          >
            <FileStack aria-hidden />
          </IconButton>
          <IconButton
            label={
              !activeFile ? t('toolNeedsFile', { tool: t('saveAs') }) : saving ? t('saving') : t('saveAs')
            }
            disabled={!activeFile || saving}
            onClick={onSave}
          >
            <SaveIcon aria-hidden />
          </IconButton>
          <ToolbarSeparator />
        </>
      )}
      {organizing && active && activeFile && (
        <Suspense>
          <PagesDialog
            document={active.document}
            file={activeFile}
            page={active.view.page}
            onClose={() => setOrganizing(false)}
          />
        </Suspense>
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
      {WindowControls && isDesktopShell() && (
        <Suspense>
          <ToolbarSeparator />
          <WindowControls />
        </Suspense>
      )}
    </header>
  )
}
