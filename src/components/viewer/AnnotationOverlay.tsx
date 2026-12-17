import clsx from 'clsx'
import { MessageSquareText, StickyNote } from 'lucide-react'
import { memo, type ReactNode } from 'react'
import { MARK_PAPER_HEX } from '../../core/edits/colors'
import { noteIconSize, pdfPointToView, pdfRectToView, type Matrix } from '../../core/edits/geometry'
import type { Annotation, Highlight, Note } from '../../core/edits/types'
import { useLocale } from '../../i18n/locale-context'

interface AnnotationOverlayProps {
  annotations: readonly Annotation[]
  transform: Matrix
  /** CSS pixels per PDF point. */
  scale: number
  /** The annotation the list of notes asked to show, if it is on this page. */
  flashId: string | null
  /** Opens the editor for a highlight or note. */
  onOpen: (annotation: Highlight | Note) => void
  /** Signatures are drawn by the caller, which owns moving and resizing them. */
  children?: ReactNode
}

/**
 * Highlights and notes over one page, in two layers above the text layer.
 *
 * The marks are multiplied into the page like ink from a highlighter (on
 * dark pages they are laid on translucent instead, see --mark-blend). Both
 * layers let the pointer through, so text stays selectable under a mark;
 * only note icons and badges take clicks. Clicks on a mark itself are
 * hit-tested by the viewer (see useAnnotationPointer).
 */
export const AnnotationOverlay = memo(function AnnotationOverlay({
  annotations,
  transform,
  scale,
  flashId,
  onOpen,
  children,
}: AnnotationOverlayProps) {
  const { t } = useLocale()
  const highlights = annotations.filter((a): a is Highlight => a.kind === 'highlight')
  const notes = annotations.filter((a): a is Note => a.kind === 'note')
  const iconSize = noteIconSize(scale)

  return (
    <>
      <div aria-hidden className="mark-layer pointer-events-none absolute inset-0">
        {highlights.map((highlight) =>
          highlight.rects.map((rect, index) => {
            const view = pdfRectToView(rect, transform, scale)
            return (
              <div
                key={`${highlight.id}-${index}`}
                data-annotation-id={index === 0 ? highlight.id : undefined}
                className={clsx('absolute rounded-[2px]', flashId === highlight.id && 'annotation-flash')}
                style={{
                  left: view.left,
                  top: view.top,
                  width: view.width,
                  height: view.height,
                  background: `var(--mark-${highlight.color})`,
                }}
              />
            )
          }),
        )}
      </div>

      <div className="pointer-events-none absolute inset-0 z-[2]">
        {highlights.map((highlight) => {
          const first = highlight.rects[0]
          if (!highlight.note.trim() || !first) return null
          // A highlight with a note shows a badge at its top corner.
          const view = pdfRectToView(first, transform, scale)
          return (
            <button
              key={highlight.id}
              type="button"
              data-annotation-control
              aria-label={t('openNote', { text: highlight.note })}
              title={highlight.note}
              onClick={() => onOpen(highlight)}
              className="pointer-events-auto absolute grid size-[18px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[#1c2430] shadow-sm ring-1 ring-black/20 transition-transform hover:scale-110"
              style={{ left: view.left + view.width, top: view.top, background: MARK_PAPER_HEX[highlight.color] }}
            >
              <MessageSquareText aria-hidden className="size-[11px]" />
            </button>
          )
        })}

        {notes.map((note) => {
          const { left, top } = pdfPointToView(note.point, transform, scale)
          const label = note.note.trim() || t('emptyNote')
          return (
            <button
              key={note.id}
              type="button"
              data-annotation-id={note.id}
              data-annotation-control
              aria-label={t('openNote', { text: label })}
              title={label}
              onClick={() => onOpen(note)}
              className={clsx(
                'pointer-events-auto absolute grid place-items-center rounded-md text-[#1c2430] shadow-md ring-1 ring-black/25 transition-transform hover:scale-110',
                flashId === note.id && 'annotation-flash',
              )}
              style={{ left, top, width: iconSize, height: iconSize, background: MARK_PAPER_HEX[note.color] }}
            >
              <StickyNote aria-hidden style={{ width: iconSize * 0.62, height: iconSize * 0.62 }} />
            </button>
          )
        })}

        {children}
      </div>
    </>
  )
})
