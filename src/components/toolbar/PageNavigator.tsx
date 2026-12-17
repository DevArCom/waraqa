import { useRef, useState } from 'react'
import { useLocale } from '../../i18n/locale-context'
import { toWesternDigits } from '../../lib/format'
import { useViewer } from '../../state/viewer-context'

interface PageNavigatorProps {
  documentId: string
  page: number
  pageCount: number
}

/** Shows the current page; type a number and press Enter to jump. */
export function PageNavigator({ documentId, page, pageCount }: PageNavigatorProps) {
  const { actions } = useViewer()
  const { t, formatNumber } = useLocale()
  // null while not editing, so the field follows scrolling.
  const [draft, setDraft] = useState<string | null>(null)
  const cancelled = useRef(false)

  const commit = () => {
    if (draft !== null && !cancelled.current) {
      const target = Number.parseInt(draft, 10)
      if (Number.isFinite(target)) actions.goToPage(documentId, target)
    }
    cancelled.current = false
    setDraft(null)
  }

  return (
    <div className="flex items-center gap-1.5 text-[13px] text-ink-muted">
      <input
        inputMode="numeric"
        aria-label={t('currentPage')}
        value={draft ?? String(page)}
        onFocus={(event) => {
          setDraft(String(page))
          event.currentTarget.select()
        }}
        onChange={(event) => setDraft(toWesternDigits(event.target.value).replace(/\D/g, ''))}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
          if (event.key === 'Escape') {
            cancelled.current = true
            event.currentTarget.blur()
          }
        }}
        className="h-7 w-11 rounded-md border border-line bg-paper text-center tabular-nums text-ink"
      />
      <span className="whitespace-nowrap">{t('ofPages', { total: formatNumber(pageCount) })}</span>
    </div>
  )
}
