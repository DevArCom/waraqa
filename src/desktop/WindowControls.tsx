import { getCurrentWindow } from '@tauri-apps/api/window'
import { Copy, Minus, Square, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { useLocale } from '../i18n/locale-context'

/**
 * Minimise, maximise/restore and close, at the inline end of the toolbar:
 * the right in English and the left in Arabic, the same place Windows puts
 * them in each language. Not used on macOS, which keeps its own buttons.
 */
export default function WindowControls() {
  const { t } = useLocale()
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    const appWindow = getCurrentWindow()
    let live = true
    const update = () => {
      void appWindow.isMaximized().then((value) => {
        if (live) setMaximized(value)
      })
    }
    update()
    const stop = appWindow.onResized(update)
    return () => {
      live = false
      void stop.then((unlisten) => unlisten())
    }
  }, [])

  const appWindow = getCurrentWindow()
  return (
    <div className="-me-2 ms-1 flex h-full shrink-0 items-stretch">
      <WindowButton label={t('minimizeWindow')} onClick={() => void appWindow.minimize()}>
        <Minus aria-hidden />
      </WindowButton>
      <WindowButton
        label={maximized ? t('restoreWindow') : t('maximizeWindow')}
        onClick={() => void appWindow.toggleMaximize()}
      >
        {maximized ? <Copy aria-hidden className="rtl:-scale-x-100" /> : <Square aria-hidden className="scale-90" />}
      </WindowButton>
      <WindowButton label={t('closeWindow')} close onClick={() => void appWindow.close()}>
        <X aria-hidden />
      </WindowButton>
    </div>
  )
}

function WindowButton({
  label,
  close = false,
  onClick,
  children,
}: {
  label: string
  close?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={clsx(
        'grid w-11 place-items-center text-ink-muted transition-colors [&_svg]:size-4 [&_svg]:stroke-[1.5]',
        close ? 'hover:bg-[#c42b1c] hover:text-white' : 'hover:bg-desk hover:text-ink',
      )}
    >
      {children}
    </button>
  )
}
