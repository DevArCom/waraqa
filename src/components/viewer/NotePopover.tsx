import { Highlighter, StickyNote, Trash2 } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { MARK_PAPER_HEX } from '../../core/edits/colors'
import type { ViewRect } from '../../core/edits/geometry'
import type { Highlight, Note } from '../../core/edits/types'
import { useLocale } from '../../i18n/locale-context'
import { useEdits } from '../../state/edits-context'
import { ColorSwatches } from '../ui/ColorSwatches'
import { DialogButton } from '../ui/Modal'

const GAP = 8

interface NotePopoverProps {
  documentId: string
  annotation: Highlight | Note
  /** The annotation's box on its page, in CSS pixels from the page's top-left. */
  box: ViewRect
  /** The pages' container: the popover is placed in it, so it scrolls with the page. */
  container: RefObject<HTMLElement | null>
  onClose: () => void
}

/**
 * Edits the note of a highlight or sticky note, its colour, or deletes it.
 * Opens under the annotation and scrolls with the page. Changes apply as
 * they are made; Escape, Done or a click elsewhere closes it.
 */
export function NotePopover({ documentId, annotation, box, container, onClose }: NotePopoverProps) {
  const { t, formatNumber } = useLocale()
  const { actions } = useEdits()
  const ref = useRef<HTMLDivElement>(null)
  const returnFocus = useRef<Element | null>(null)
  const isHighlight = annotation.kind === 'highlight'
  const title = t(isHighlight ? 'editHighlight' : 'editNote', { page: formatNumber(annotation.page) })

  // Below the annotation, kept inside the pages' container.
  useLayoutEffect(() => {
    const panel = ref.current
    const page = container.current?.querySelector<HTMLElement>(`[data-page="${annotation.page}"]`)
    if (!panel || !page || !container.current) return
    const room = container.current.clientWidth
    const centre = page.offsetLeft + box.left + box.width / 2
    const left = Math.min(Math.max(centre - panel.offsetWidth / 2, GAP), room - panel.offsetWidth - GAP)
    panel.style.left = `${left}px`
    panel.style.top = `${page.offsetTop + box.top + box.height + GAP}px`
  }, [container, annotation.page, box.left, box.top, box.width, box.height])

  useEffect(() => {
    returnFocus.current = document.activeElement
    ref.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [])

  const close = (restoreFocus: boolean) => {
    onClose()
    const previous = returnFocus.current
    if (restoreFocus && previous instanceof HTMLElement && previous.isConnected) previous.focus()
  }

  // A press anywhere else closes it; the press itself still does its job.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [onClose])

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={title}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation()
          close(true)
        }
      }}
      className="absolute z-20 flex w-72 flex-col gap-3 rounded-xl bg-chrome p-3 text-ink shadow-[0_14px_40px_-12px_rgb(0_0_0/0.45)] ring-1 ring-line"
    >
      <div className="flex items-center gap-2 text-[13px] font-medium text-ink-muted">
        {isHighlight ? (
          <Highlighter aria-hidden className="size-4" />
        ) : (
          <StickyNote aria-hidden className="size-4" />
        )}
        <span>{title}</span>
      </div>

      {isHighlight && annotation.text && (
        <blockquote
          dir="auto"
          className="line-clamp-3 border-s-[3px] ps-2.5 text-[13px] leading-relaxed text-ink-muted"
          style={{ borderColor: MARK_PAPER_HEX[annotation.color] }}
        >
          {annotation.text}
        </blockquote>
      )}

      <textarea
        autoFocus
        dir="auto"
        rows={4}
        value={annotation.note}
        aria-label={t('noteLabel')}
        placeholder={t('notePlaceholder')}
        onChange={(event) => actions.setNote(documentId, annotation.id, event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) close(true)
        }}
        className="w-full resize-none rounded-lg bg-paper px-3 py-2 text-[14px] leading-relaxed text-ink outline-none ring-1 ring-line placeholder:text-ink-muted focus:ring-2 focus:ring-accent"
      />

      <div className="flex items-center gap-2">
        <ColorSwatches
          value={annotation.color}
          onChange={(color) => {
            actions.setColor(documentId, annotation.id, color)
            actions.chooseColor(color)
          }}
          className="-ms-1 flex-1"
        />
        <button
          type="button"
          aria-label={t('deleteAnnotation')}
          title={t('deleteAnnotation')}
          onClick={() => {
            actions.remove(documentId, annotation.id)
            onClose()
          }}
          className="grid size-8 place-items-center rounded-md text-danger transition-colors hover:bg-desk"
        >
          <Trash2 aria-hidden className="size-[18px]" />
        </button>
        <DialogButton tone="primary" className="h-8 px-3" onClick={() => close(true)}>
          {t('doneEditing')}
        </DialogButton>
      </div>
    </div>
  )
}
