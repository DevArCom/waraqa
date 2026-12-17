import { useEffect, useEffectEvent } from 'react'
import { useConfirm } from '../components/ui/confirm-context'
import { useLocale } from '../i18n/locale-context'
import { isDesktopShell } from '../lib/platform'
import { useEdits } from './edits-context'

/**
 * Keeps unsaved changes from being lost when the app goes away: the browser
 * asks before leaving the page, and the desktop window asks before closing.
 */
export function useUnsavedGuard() {
  const { state } = useEdits()
  const confirm = useConfirm()
  const { t } = useLocale()
  const unsaved = Object.values(state.documents).some((edits) => edits.dirty)
  const desktop = __DESKTOP__ && isDesktopShell()

  useEffect(() => {
    if (!unsaved || desktop) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [unsaved, desktop])

  const mayClose = useEffectEvent(async () => {
    if (!unsaved) return true
    return confirm({
      title: t('quitTitle'),
      body: t('quitBody'),
      confirmLabel: t('closeWithoutSaving'),
      cancelLabel: t('cancel'),
      danger: true,
    })
  })

  useEffect(() => {
    if (!__DESKTOP__ || !desktop) return
    let live = true
    let stop: (() => void) | undefined
    void import('../desktop/close-guard').then(({ guardWindowClose }) => {
      if (live) stop = guardWindowClose(() => mayClose())
    })
    return () => {
      live = false
      stop?.()
    }
  }, [desktop])
}
