import { FileWarning, LoaderCircle } from 'lucide-react'
import type { DocumentFailure, PdfDocument } from '../../core/documents/types'
import { useLocale } from '../../i18n/locale-context'
import type { MessageKey } from '../../i18n/messages'
import { formatBytes } from '../../lib/format'
import { useViewer } from '../../state/viewer-context'
import { PasswordPrompt } from './PasswordPrompt'

const FAILURE_TEXT: Record<DocumentFailure, [MessageKey, MessageKey]> = {
  invalid: ['failedInvalidTitle', 'failedInvalidBody'],
  unknown: ['failedUnknownTitle', 'failedUnknownBody'],
}

interface DocumentStatusViewProps {
  document: PdfDocument
  onUnlock: (id: string, password: string) => void
}

/**
 * Shown in the workspace while a file opens, while it waits for its
 * password, or when it could not be opened.
 */
export function DocumentStatusView({ document, onUnlock }: DocumentStatusViewProps) {
  const { t, formatNumber } = useLocale()
  const { actions } = useViewer()
  const { status } = document

  if (status.state === 'loading') {
    return (
      <div role="status" className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <LoaderCircle aria-hidden className="size-7 animate-spin text-accent" />
        <p dir="auto" className="max-w-md truncate text-[15px] text-ink">
          {t('opening', { name: document.name })}
        </p>
        <p className="text-xs tabular-nums text-ink-muted">{formatBytes(document.sizeBytes, formatNumber)}</p>
      </div>
    )
  }

  if (status.state === 'locked') {
    return (
      <PasswordPrompt
        document={document}
        checking={status.checking}
        wrongPassword={status.wrongPassword}
        onUnlock={(password) => onUnlock(document.id, password)}
        onClose={() => actions.closeDocument(document.id)}
      />
    )
  }

  if (status.state !== 'failed') return null
  const [titleKey, bodyKey] = FAILURE_TEXT[status.reason]

  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <FileWarning aria-hidden strokeWidth={1.5} className="mb-2 size-9 text-accent" />
      <p dir="auto" className="max-w-md truncate text-sm text-ink-muted">
        {document.name}
      </p>
      <h2 className="text-lg font-semibold text-ink">{t(titleKey)}</h2>
      <p className="max-w-sm text-balance text-[15px] leading-relaxed text-ink-muted">{t(bodyKey)}</p>
      <button
        type="button"
        onClick={() => actions.closeDocument(document.id)}
        className="mt-4 inline-flex h-10 items-center rounded-lg px-4 font-medium text-accent ring-1 ring-inset ring-line transition-colors hover:bg-accent-soft"
      >
        {t('closeFile')}
      </button>
    </div>
  )
}
