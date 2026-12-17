import { FileWarning, LoaderCircle, LockKeyhole } from 'lucide-react'
import type { PdfDocument } from '../../core/documents/types'
import { useLocale } from '../../i18n/locale-context'
import type { MessageKey } from '../../i18n/messages'
import { formatBytes } from '../../lib/format'
import { useViewer } from '../../state/viewer-context'

const FAILURE_TEXT: Record<'password' | 'invalid' | 'unknown', [MessageKey, MessageKey]> = {
  password: ['failedPasswordTitle', 'failedPasswordBody'],
  invalid: ['failedInvalidTitle', 'failedInvalidBody'],
  unknown: ['failedUnknownTitle', 'failedUnknownBody'],
}

/** Shown in the workspace while a file opens, or when it could not be opened. */
export function DocumentStatusView({ document }: { document: PdfDocument }) {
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

  if (status.state !== 'failed') return null
  const [titleKey, bodyKey] = FAILURE_TEXT[status.reason]
  const Icon = status.reason === 'password' ? LockKeyhole : FileWarning

  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <Icon aria-hidden strokeWidth={1.5} className="mb-2 size-9 text-accent" />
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
