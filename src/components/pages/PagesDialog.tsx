import clsx from 'clsx'
import { ArrowDown, ArrowUp, Combine, FilePlus, FileText, Plus, Scissors, Trash2, X } from 'lucide-react'
import { useId, useRef, useState, type ReactNode } from 'react'
import { parsePageRanges, type PageRangeError } from '../../core/documents/page-ranges'
import type { PdfDocument } from '../../core/documents/types'
import { PdfSourceError } from '../../core/export/pdf-writer-errors'
import type { PdfFileHandle } from '../../core/files/file-adapter'
import { useFileAdapter } from '../../core/files/file-adapter-context'
import { useLocale } from '../../i18n/locale-context'
import type { MessageKey } from '../../i18n/messages'
import { useDocumentEdits } from '../../state/edits-context'
import { useViewer } from '../../state/viewer-context'
import { DialogButton, Modal } from '../ui/Modal'
import { usePageOperations, type MergeItem } from './usePageOperations'

type Mode = 'merge' | 'extract' | 'delete'

const MODES: Array<{ id: Mode; label: MessageKey; icon: typeof Combine }> = [
  { id: 'merge', label: 'mergeTab', icon: Combine },
  { id: 'extract', label: 'extractTab', icon: Scissors },
  { id: 'delete', label: 'deleteTab', icon: Trash2 },
]

const RANGE_ERRORS: Record<PageRangeError | 'allPages', MessageKey> = {
  empty: 'rangeEmpty',
  invalid: 'rangeInvalid',
  outOfRange: 'rangeOutOfRange',
  allPages: 'rangeAllPages',
}

interface PagesDialogProps {
  /** The active document: a PDF file, open and ready. */
  document: PdfDocument
  file: PdfFileHandle
  /** The page being read: the ranges start there. */
  page: number
  onClose: () => void
}

/** Merge PDFs, extract pages into a new tab, or delete pages from this one. */
export function PagesDialog({ document, file, page, onClose }: PagesDialogProps) {
  const { t, formatNumber } = useLocale()
  const { state } = useViewer()
  const adapter = useFileAdapter()
  const operations = usePageOperations()
  const { annotations } = useDocumentEdits(document.id)
  const [mode, setMode] = useState<Mode>('merge')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [range, setRange] = useState(String(page))
  const rangeId = useId()
  const total = document.pages.length

  const [items, setItems] = useState<MergeItem[]>(() => [
    { key: document.id, name: document.name, file, documentId: document.id, pageCount: total },
  ])
  // Other open PDFs that can join the merge.
  const openOthers = state.documents.flatMap((doc): MergeItem[] =>
    doc.source.kind === 'file' && doc.status.state === 'ready' && !items.some((item) => item.documentId === doc.id)
      ? [{ key: doc.id, name: doc.name, file: doc.source.file, documentId: doc.id, pageCount: doc.pages.length }]
      : [],
  )

  const changeMode = (next: Mode) => {
    setMode(next)
    setError(null)
  }

  const run = async (operation: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await operation()
      onClose()
    } catch (failure) {
      setBusy(false)
      if (failure instanceof PdfSourceError) {
        const name = mode === 'merge' ? items[failure.index]?.name : document.name
        setError(t(failure.reason === 'needsPassword' ? 'sourceNeedsPassword' : 'sourceInvalid', { name: name ?? '' }))
      } else {
        console.error(failure)
        setError(t('pagesFailed'))
      }
    }
  }

  const parsedRange = (): number[] | null => {
    const result = parsePageRanges(range, total)
    let problem: PageRangeError | 'allPages' | null = 'error' in result ? result.error : null
    if (!problem && mode === 'delete' && 'pages' in result && result.pages.length === total) problem = 'allPages'
    if (problem) {
      setError(t(RANGE_ERRORS[problem], { total: formatNumber(total) }))
      return null
    }
    return 'pages' in result ? result.pages : null
  }

  const submit = () => {
    if (busy) return
    if (mode === 'merge') {
      if (items.length >= 2) void run(() => operations.merge(items))
      return
    }
    const pages = parsedRange()
    if (!pages) return
    if (mode === 'extract') void run(() => operations.extract(document, file, pages))
    else void run(() => operations.remove(document, file, pages, page))
  }

  const addFiles = async () => {
    const picked = await adapter.pickPdfFiles()
    if (picked.length === 0) return
    setItems((list) => [...list, ...picked.map((handle) => ({ key: handle.id, name: handle.name, file: handle }))])
    setError(null)
  }

  const move = (index: number, by: number) => {
    setItems((list) => {
      const next = [...list]
      const [item] = next.splice(index, 1)
      next.splice(index + by, 0, item)
      return next
    })
  }

  // Annotations on the pages about to be deleted, for the warning.
  const doomed = (() => {
    if (mode !== 'delete') return 0
    const result = parsePageRanges(range, total)
    if (!('pages' in result)) return 0
    const pages = new Set(result.pages)
    return annotations.filter((annotation) => pages.has(annotation.page)).length
  })()

  const action: Record<Mode, MessageKey> = { merge: 'mergeAction', extract: 'extractAction', delete: 'deleteAction' }

  return (
    <Modal
      title={t('organizePages')}
      onClose={() => {
        if (!busy) onClose()
      }}
      className="w-[min(100%-2rem,32rem)]"
      footer={
        <>
          <DialogButton onClick={onClose} disabled={busy}>
            {t('cancel')}
          </DialogButton>
          <DialogButton
            tone={mode === 'delete' ? 'danger' : 'primary'}
            disabled={busy || (mode === 'merge' && items.length < 2)}
            onClick={submit}
          >
            {busy ? t('working') : t(action[mode])}
          </DialogButton>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
      >
        <ModeTabs mode={mode} onChange={changeMode} />

        <div id="pages-panel" role="tabpanel" aria-labelledby={`pages-tab-${mode}`} className="flex flex-col gap-3">
          {mode === 'merge' ? (
            <>
              <p className="text-[13px] text-ink-muted">{t('mergeIntro')}</p>
              <ol className="flex flex-col gap-1.5">
                {items.map((item, index) => (
                  <li
                    key={item.key}
                    className="flex h-11 items-center gap-2 rounded-lg bg-desk pe-1.5 ps-3 text-[13px]"
                  >
                    <FileText aria-hidden className="size-4 shrink-0 text-ink-muted" />
                    <span dir="auto" className="min-w-0 flex-1 truncate text-start" title={item.name}>
                      {item.name}
                    </span>
                    {item.pageCount !== undefined && (
                      <span className="shrink-0 text-[12px] text-ink-muted">
                        {t('pageCount', { count: formatNumber(item.pageCount) })}
                      </span>
                    )}
                    <RowButton
                      label={t('moveUp', { name: item.name })}
                      disabled={busy || index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp aria-hidden className="size-4" />
                    </RowButton>
                    <RowButton
                      label={t('moveDown', { name: item.name })}
                      disabled={busy || index === items.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown aria-hidden className="size-4" />
                    </RowButton>
                    <RowButton
                      label={t('removeFromList', { name: item.name })}
                      disabled={busy}
                      onClick={() => setItems((list) => list.filter((other) => other.key !== item.key))}
                    >
                      <X aria-hidden className="size-4" />
                    </RowButton>
                  </li>
                ))}
              </ol>

              <div className="flex flex-wrap items-center gap-2">
                <DialogButton onClick={() => void addFiles()} disabled={busy} className="h-8 px-3 text-[13px]">
                  <FilePlus aria-hidden className="size-4" />
                  {t('addFiles')}
                </DialogButton>
                {openOthers.map((other) => (
                  <button
                    key={other.key}
                    type="button"
                    disabled={busy}
                    aria-label={t('addOpenDocument', { name: other.name })}
                    title={t('addOpenDocument', { name: other.name })}
                    onClick={() => setItems((list) => [...list, other])}
                    className="inline-flex h-8 max-w-56 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-ink-muted ring-1 ring-inset ring-line transition-colors enabled:hover:bg-desk enabled:hover:text-ink disabled:opacity-50"
                  >
                    <Plus aria-hidden className="size-3.5 shrink-0" />
                    <span dir="auto" className="truncate">
                      {other.name}
                    </span>
                  </button>
                ))}
              </div>
              {items.length < 2 && <p className="text-[13px] text-ink-muted">{t('mergeNeedsTwo')}</p>}
            </>
          ) : (
            <>
              <p className="text-[13px] text-ink-muted">{t(mode === 'extract' ? 'extractIntro' : 'deleteIntro')}</p>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={rangeId} className="text-[13px] font-medium">
                  {t(mode === 'extract' ? 'pagesToExtract' : 'pagesToDelete')}
                </label>
                <input
                  id={rangeId}
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={range}
                  disabled={busy}
                  aria-describedby={`${rangeId}-hint`}
                  aria-invalid={error !== null}
                  onChange={(event) => {
                    setRange(event.target.value)
                    setError(null)
                  }}
                  className="h-9 rounded-lg bg-paper px-3 text-sm ring-1 ring-inset ring-line focus:outline-none focus:ring-2 focus:ring-accent aria-[invalid=true]:ring-danger"
                />
                <p id={`${rangeId}-hint`} className="text-[12px] text-ink-muted">
                  {t('pageRangeHint', { total: formatNumber(total) })}
                </p>
              </div>
              {doomed > 0 && <p className="text-[13px] text-ink">{t('deleteRemovesAnnotations')}</p>}
            </>
          )}

          {error && (
            <p role="alert" className="text-[13px] text-danger">
              {error}
            </p>
          )}
        </div>
      </form>
    </Modal>
  )
}

function RowButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-8 shrink-0 place-items-center rounded-md text-ink-muted transition-colors enabled:hover:bg-paper enabled:hover:text-ink disabled:opacity-35"
    >
      {children}
    </button>
  )
}

function ModeTabs({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  const { t, dir } = useLocale()
  const refs = useRef(new Map<Mode, HTMLButtonElement>())
  return (
    <div role="tablist" aria-label={t('pageTools')} className="grid grid-cols-3 gap-1 rounded-lg bg-desk p-1">
      {MODES.map(({ id, label, icon: Icon }, index) => (
        <button
          key={id}
          ref={(element) => {
            if (element) refs.current.set(id, element)
          }}
          type="button"
          role="tab"
          id={`pages-tab-${id}`}
          aria-selected={mode === id}
          aria-controls="pages-panel"
          tabIndex={mode === id ? 0 : -1}
          onClick={() => onChange(id)}
          onKeyDown={(event) => {
            // Arrows follow the reading direction; Home and End go to the ends.
            const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
            const back = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
            let next: number
            if (event.key === forward) next = (index + 1) % MODES.length
            else if (event.key === back) next = (index - 1 + MODES.length) % MODES.length
            else if (event.key === 'Home') next = 0
            else if (event.key === 'End') next = MODES.length - 1
            else return
            event.preventDefault()
            onChange(MODES[next].id)
            refs.current.get(MODES[next].id)?.focus()
          }}
          className={clsx(
            'flex h-8 items-center justify-center gap-2 rounded-md text-[13px] font-medium transition-colors',
            mode === id ? 'bg-paper text-ink shadow-sm' : 'text-ink-muted hover:text-ink',
          )}
        >
          <Icon aria-hidden className="size-4" />
          {t(label)}
        </button>
      ))}
    </div>
  )
}
