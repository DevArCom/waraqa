import { ChevronDown, ChevronUp, Highlighter, Search, Signature, StickyNote, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useLocale } from '../../i18n/locale-context'
import { useEdits } from '../../state/edits-context'
import { useViewer } from '../../state/viewer-context'
import type { ReadingTool } from '../../state/viewer-state'
import { ColorSwatches } from '../ui/ColorSwatches'
import { IconButton, ToolbarSeparator } from '../ui/IconButton'

export const SEARCH_INPUT_ID = 'document-search'

interface FloatingToolsProps {
  matchCount: number
  searching: boolean
  /** Whether the document takes highlights and notes (real PDFs, not the samples). */
  editable: boolean
  /** Opens the dialog that makes a signature to place on the current page. */
  onAddSignature: () => void
}

/** Highlight, note and search, floating at the bottom of the workspace, away from the text. */
export function FloatingTools({ matchCount, searching, editable, onAddSignature }: FloatingToolsProps) {
  const { state, actions } = useViewer()
  const edits = useEdits()
  const { t, formatNumber } = useLocale()
  const inputRef = useRef<HTMLInputElement>(null)
  const { search } = state
  const tool = editable ? state.tool : 'none'

  useEffect(() => {
    if (search.open) inputRef.current?.focus()
  }, [search.open])

  const toggleTool = (next: ReadingTool) => actions.setTool(tool === next ? 'none' : next)

  const step = (delta: number) => {
    if (matchCount === 0) return
    actions.setSearchIndex((search.index + delta + matchCount) % matchCount)
  }

  let status = ''
  if (search.query.trim()) {
    status =
      matchCount > 0
        ? t('matchPosition', {
            current: formatNumber(search.index + 1),
            total: formatNumber(matchCount),
          })
        : searching
          ? t('searching')
          : t('noMatches')
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex justify-center px-4">
      <div
        role="toolbar"
        aria-label={t('readingTools')}
        className="pointer-events-auto flex items-center gap-1 rounded-xl border border-line bg-chrome/90 p-1 shadow-[0_10px_30px_-12px_rgb(0_0_0/0.35)] backdrop-blur-md"
      >
        <IconButton
          label={editable ? t('highlight') : t('toolNeedsFile', { tool: t('highlight') })}
          pressed={tool === 'highlight'}
          disabled={!editable}
          onClick={() => toggleTool('highlight')}
        >
          <Highlighter aria-hidden />
        </IconButton>
        <IconButton
          label={editable ? t('addNote') : t('toolNeedsFile', { tool: t('addNote') })}
          pressed={tool === 'note'}
          disabled={!editable}
          onClick={() => toggleTool('note')}
        >
          <StickyNote aria-hidden />
        </IconButton>
        <IconButton
          label={editable ? t('addSignature') : t('toolNeedsFile', { tool: t('addSignature') })}
          disabled={!editable}
          onClick={onAddSignature}
        >
          <Signature aria-hidden />
        </IconButton>
        {tool !== 'none' && (
          <div className="flex items-center gap-2 ps-1">
            <ColorSwatches value={edits.state.color} onChange={edits.actions.chooseColor} />
            <span className="hidden whitespace-nowrap pe-1 text-xs text-ink-muted lg:inline">
              {t(tool === 'highlight' ? 'highlightHint' : 'noteHint')}
            </span>
          </div>
        )}
        <ToolbarSeparator />

        {search.open ? (
          <div className="flex items-center gap-1">
            <div className="flex h-8 items-center gap-2 rounded-md bg-paper pe-2 ps-2 ring-1 ring-line focus-within:ring-2 focus-within:ring-accent">
              <Search aria-hidden className="size-4 shrink-0 text-ink-muted" />
              <input
                ref={inputRef}
                id={SEARCH_INPUT_ID}
                type="text"
                dir="auto"
                enterKeyHint="search"
                aria-label={t('search')}
                placeholder={t('searchPlaceholder')}
                value={search.query}
                onChange={(event) => actions.setSearchQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') step(event.shiftKey ? -1 : 1)
                  if (event.key === 'Escape') actions.closeSearch()
                }}
                className="w-28 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted sm:w-44"
              />
            </div>
            <span aria-live="polite" className="min-w-14 px-1 text-center text-xs tabular-nums text-ink-muted">
              {status}
            </span>
            <IconButton label={t('previousMatch')} disabled={matchCount === 0} onClick={() => step(-1)}>
              <ChevronUp aria-hidden />
            </IconButton>
            <IconButton label={t('nextMatch')} disabled={matchCount === 0} onClick={() => step(1)}>
              <ChevronDown aria-hidden />
            </IconButton>
            <IconButton label={t('closeSearch')} onClick={actions.closeSearch}>
              <X aria-hidden />
            </IconButton>
          </div>
        ) : (
          <IconButton label={t('search')} onClick={actions.openSearch}>
            <Search aria-hidden />
          </IconButton>
        )}
      </div>
    </div>
  )
}
