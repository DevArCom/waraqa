import { useConfirm } from '../components/ui/confirm-context'
import { useLocale } from '../i18n/locale-context'
import { useEdits } from './edits-context'
import { useViewer } from './viewer-context'

/** Closes a document, asking first if it has unsaved changes. */
export function useCloseDocument(): (id: string) => Promise<void> {
  const { state, actions } = useViewer()
  const edits = useEdits()
  const confirm = useConfirm()
  const { t } = useLocale()

  return async (id: string) => {
    const document = state.documents.find((doc) => doc.id === id)
    if (!document) return
    if (edits.state.documents[id]?.dirty) {
      const confirmed = await confirm({
        title: t('discardTitle', { name: document.name }),
        body: t('discardBody'),
        confirmLabel: t('closeWithoutSaving'),
        cancelLabel: t('cancel'),
        danger: true,
      })
      if (!confirmed) return
    }
    actions.closeDocument(id)
    edits.actions.discard(id)
  }
}
