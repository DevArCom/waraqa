import clsx from 'clsx'
import { X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { pdfRectToView, viewRectToPdf, type Matrix, type PdfRect, type ViewRect } from '../../core/edits/geometry'
import type { Signature } from '../../core/edits/types'
import { useLocale } from '../../i18n/locale-context'

/** Smallest signature width on screen while resizing, in CSS pixels. */
const MIN_WIDTH = 32

type Corner = 'nw' | 'ne' | 'sw' | 'se'
const CORNERS: Corner[] = ['nw', 'ne', 'sw', 'se']

interface Drag {
  pointerId: number
  x: number
  y: number
  start: ViewRect
  /** Moving the whole signature, or resizing from a corner. */
  corner: Corner | null
}

interface SignatureFrameProps {
  signature: Signature
  transform: Matrix
  /** CSS pixels per PDF point. */
  scale: number
  /** The page's size on screen, which the signature stays inside. */
  pageWidth: number
  pageHeight: number
  selected: boolean
  flash: boolean
  onSelect: () => void
  onDeselect: () => void
  onChange: (rect: PdfRect) => void
  onDelete: () => void
}

/**
 * A signature on the page. Selected, it shows a frame: drag it to move,
 * drag a corner to resize (the proportions stay), arrow keys nudge it and
 * Delete removes it. The new place is stored when the drag ends.
 */
export function SignatureFrame({
  signature,
  transform,
  scale,
  pageWidth,
  pageHeight,
  selected,
  flash,
  onSelect,
  onDeselect,
  onChange,
  onDelete,
}: SignatureFrameProps) {
  const { t, formatNumber } = useLocale()
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const [draft, setDraft] = useState<ViewRect | null>(null)
  const view = draft ?? pdfRectToView(signature.rect, transform, scale)
  const aspect = signature.image.width / signature.image.height

  // A press anywhere else lets go of the signature.
  useEffect(() => {
    if (!selected) return
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onDeselect()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [selected, onDeselect])

  const commit = (rect: ViewRect) => onChange(viewRectToPdf(rect, transform, scale))

  const startDrag = (event: ReactPointerEvent, corner: Corner | null) => {
    if (event.button !== 0) return
    // No text selection, and no note dropped by the note tool.
    event.preventDefault()
    event.stopPropagation()
    onSelect()
    ref.current?.focus({ preventScroll: true })
    ref.current?.setPointerCapture(event.pointerId)
    drag.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, start: view, corner }
  }

  const onPointerMove = (event: ReactPointerEvent) => {
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return
    const dx = event.clientX - current.x
    const dy = event.clientY - current.y
    setDraft(
      current.corner
        ? resized(current.start, current.corner, dx, aspect, pageWidth, pageHeight)
        : moved(current.start, dx, dy, pageWidth, pageHeight),
    )
  }

  const endDrag = (event: ReactPointerEvent) => {
    const current = drag.current
    if (!current || current.pointerId !== event.pointerId) return
    drag.current = null
    if (draft) commit(draft)
    setDraft(null)
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      onDelete()
      return
    }
    if (event.key === 'Escape') {
      onDeselect()
      return
    }
    const step = event.shiftKey ? 10 : 1
    const deltas: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const delta = deltas[event.key]
    if (!delta) return
    event.preventDefault()
    onSelect()
    commit(moved(view, delta[0], delta[1], pageWidth, pageHeight))
  }

  return (
    <div
      ref={ref}
      role="group"
      tabIndex={0}
      aria-label={t('signatureOnPage', { page: formatNumber(signature.page) })}
      data-annotation-id={signature.id}
      data-annotation-control
      onPointerDown={(event) => startDrag(event, null)}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onFocus={onSelect}
      onKeyDown={onKeyDown}
      className={clsx(
        'pointer-events-auto absolute touch-none select-none outline-none',
        selected ? 'cursor-move' : 'cursor-pointer',
        flash && 'annotation-flash',
      )}
      style={{ left: view.left, top: view.top, width: view.width, height: view.height }}
    >
      <img
        src={signature.image.url}
        alt=""
        draggable={false}
        className="signature-image pointer-events-none size-full"
      />
      {selected && (
        <>
          <div aria-hidden className="pointer-events-none absolute -inset-1 rounded-[3px] border border-dashed border-accent" />
          {CORNERS.map((corner) => (
            <span
              key={corner}
              aria-hidden
              title={t('resizeSignature')}
              onPointerDown={(event) => startDrag(event, corner)}
              className={clsx(
                'absolute size-3 rounded-full border-2 border-accent bg-paper',
                corner === 'nw' && '-left-2.5 -top-2.5 cursor-nwse-resize',
                corner === 'ne' && '-right-2.5 -top-2.5 cursor-nesw-resize',
                corner === 'sw' && '-bottom-2.5 -left-2.5 cursor-nesw-resize',
                corner === 'se' && '-bottom-2.5 -right-2.5 cursor-nwse-resize',
              )}
            />
          ))}
          <button
            type="button"
            aria-label={t('deleteSignature')}
            title={t('deleteSignature')}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onDelete}
            className="absolute -top-9 left-1/2 grid size-7 -translate-x-1/2 place-items-center rounded-full bg-chrome text-danger shadow-md ring-1 ring-line hover:bg-desk"
          >
            <X aria-hidden className="size-4" />
          </button>
        </>
      )}
    </div>
  )
}

function moved(rect: ViewRect, dx: number, dy: number, pageWidth: number, pageHeight: number): ViewRect {
  return {
    ...rect,
    left: clamp(rect.left + dx, 0, pageWidth - rect.width),
    top: clamp(rect.top + dy, 0, pageHeight - rect.height),
  }
}

/** Resizes from a corner, keeping the proportions and the opposite corner in place. */
function resized(
  rect: ViewRect,
  corner: Corner,
  dx: number,
  aspect: number,
  pageWidth: number,
  pageHeight: number,
): ViewRect {
  const west = corner === 'nw' || corner === 'sw'
  const north = corner === 'nw' || corner === 'ne'
  const right = rect.left + rect.width
  const bottom = rect.top + rect.height
  // Room towards the dragged corner, from the corner that stays.
  const roomX = west ? right : pageWidth - rect.left
  const roomY = north ? bottom : pageHeight - rect.top
  const width = clamp(rect.width + (west ? -dx : dx), MIN_WIDTH, Math.min(roomX, roomY * aspect))
  const height = width / aspect
  return {
    left: west ? right - width : rect.left,
    top: north ? bottom - height : rect.top,
    width,
    height,
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max))
}
