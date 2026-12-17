import clsx from 'clsx'
import { Eraser, ImageUp, PenLine } from 'lucide-react'
import { useEffect, useEffectEvent, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import {
  drawStrokes,
  imageFileToSignature,
  SignatureImageError,
  strokesToSignature,
  type Stroke,
} from '../../core/edits/signature-image'
import type { SignatureImage } from '../../core/edits/types'
import { useLocale } from '../../i18n/locale-context'
import type { MessageKey } from '../../i18n/messages'
import { DialogButton, Modal } from '../ui/Modal'

const INKS: Array<{ id: string; color: string; label: MessageKey }> = [
  { id: 'black', color: '#1c2430', label: 'inkBlack' },
  { id: 'blue', color: '#1d4f91', label: 'inkBlue' },
  { id: 'green', color: '#1f5e3b', label: 'inkGreen' },
]

/** Line width in CSS pixels; a pen's pressure moves it between 60% and 150%. */
const BASE_WIDTH = 2.6

type Mode = 'draw' | 'upload'

interface SignatureDialogProps {
  /** The page the signature will be placed on, for the button's label. */
  page: number
  onPlace: (image: SignatureImage) => void
  onClose: () => void
}

/** Draw a signature, or choose a PNG of one, to place on the page. */
export function SignatureDialog({ page, onPlace, onClose }: SignatureDialogProps) {
  const { t, formatNumber } = useLocale()
  const [mode, setMode] = useState<Mode>('draw')
  const [ink, setInk] = useState(INKS[0].color)
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [upload, setUpload] = useState<SignatureImage | null>(null)
  const [error, setError] = useState<MessageKey | null>(null)

  const ready = mode === 'draw' ? strokes.length > 0 : upload !== null

  const place = () => {
    const image = mode === 'draw' ? strokesToSignature(strokes, ink) : upload
    if (image) onPlace(image)
  }

  return (
    <Modal
      title={t('signatureTitle')}
      onClose={onClose}
      className="w-[min(100%-2rem,32rem)]"
      footer={
        <>
          <DialogButton onClick={onClose}>{t('cancel')}</DialogButton>
          <DialogButton tone="primary" disabled={!ready} onClick={place}>
            {t('placeSignature', { page: formatNumber(page) })}
          </DialogButton>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ModeTabs mode={mode} onChange={setMode} />

        {mode === 'draw' ? (
          <div id="signature-panel" role="tabpanel" aria-labelledby="signature-tab-draw" className="flex flex-col gap-3">
            <DrawingPad strokes={strokes} ink={ink} onChange={setStrokes} />
            <div className="flex items-center gap-3">
              <fieldset className="flex items-center gap-1.5">
                <legend className="sr-only">{t('inkColor')}</legend>
                <span aria-hidden className="pe-1 text-[13px] text-ink-muted">
                  {t('inkColor')}
                </span>
                {INKS.map(({ id, color, label }) => (
                  <label key={id} title={t(label)} className="grid size-7 cursor-pointer place-items-center">
                    <input
                      type="radio"
                      name="signature-ink"
                      checked={ink === color}
                      onChange={() => setInk(color)}
                      aria-label={t(label)}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden
                      className={clsx(
                        'size-5 rounded-full transition-transform peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
                        ink === color ? 'scale-110 shadow-[0_0_0_2px_var(--chrome),0_0_0_4px_var(--ink-muted)]' : 'hover:scale-110',
                      )}
                      style={{ background: color }}
                    />
                  </label>
                ))}
              </fieldset>
              <DialogButton className="ms-auto h-8 px-3" disabled={strokes.length === 0} onClick={() => setStrokes([])}>
                <Eraser aria-hidden className="size-4" />
                {t('clearSignature')}
              </DialogButton>
            </div>
          </div>
        ) : (
          <div id="signature-panel" role="tabpanel" aria-labelledby="signature-tab-upload">
            <UploadPanel
              image={upload}
              error={error}
              onImage={(image) => {
                setUpload(image)
                setError(null)
              }}
              onError={setError}
            />
          </div>
        )}

        <p className="text-xs leading-relaxed text-ink-muted">{t('signatureDisclaimer')}</p>
      </div>
    </Modal>
  )
}

function ModeTabs({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  const { t } = useLocale()
  const refs = useRef(new Map<Mode, HTMLButtonElement>())
  const tabs: Array<{ id: Mode; label: MessageKey; icon: typeof PenLine }> = [
    { id: 'draw', label: 'drawSignature', icon: PenLine },
    { id: 'upload', label: 'uploadSignature', icon: ImageUp },
  ]
  return (
    <div role="tablist" aria-label={t('signatureWays')} className="grid grid-cols-2 gap-1 rounded-lg bg-desk p-1">
      {tabs.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          ref={(element) => {
            if (element) refs.current.set(id, element)
          }}
          type="button"
          role="tab"
          id={`signature-tab-${id}`}
          aria-selected={mode === id}
          aria-controls="signature-panel"
          tabIndex={mode === id ? 0 : -1}
          onClick={() => onChange(id)}
          onKeyDown={(event) => {
            // Two tabs: any horizontal arrow moves to the other one.
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            const other = id === 'draw' ? 'upload' : 'draw'
            onChange(other)
            refs.current.get(other)?.focus()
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

/** A sheet to sign on with a mouse, finger or pen. */
function DrawingPad({
  strokes,
  ink,
  onChange,
}: {
  strokes: Stroke[]
  ink: string
  onChange: (strokes: Stroke[]) => void
}) {
  const { t } = useLocale()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // The stroke being drawn lives here, so a move doesn't re-render the dialog.
  const current = useRef<Stroke | null>(null)

  const redraw = (extra?: Stroke) => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, canvas.width, canvas.height)
    drawStrokes(context, extra ? [...strokes, extra] : strokes, ink, window.devicePixelRatio || 1)
  }

  useEffect(redraw, [strokes, ink])

  // Keep the bitmap at the canvas's size on screen, in device pixels.
  const fitCanvas = useEffectEvent(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
    redraw(current.current ?? undefined)
  })
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const observer = new ResizeObserver(() => fitCanvas())
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  const point = (event: ReactPointerEvent<HTMLCanvasElement> | PointerEvent) => {
    const box = canvasRef.current!.getBoundingClientRect()
    // Mice report 0.5 while pressed; only pens and touch vary it.
    const pressure = event.pointerType === 'pen' && event.pressure > 0 ? event.pressure : 0.5
    return { x: event.clientX - box.left, y: event.clientY - box.top, width: BASE_WIDTH * (0.6 + pressure * 0.9) * 1.1 }
  }

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={t('drawArea')}
        onPointerDown={(event) => {
          if (event.button !== 0) return
          event.preventDefault()
          event.currentTarget.setPointerCapture(event.pointerId)
          current.current = [point(event)]
          redraw(current.current)
        }}
        onPointerMove={(event) => {
          const stroke = current.current
          if (!stroke) return
          for (const sample of event.nativeEvent.getCoalescedEvents?.() ?? [event.nativeEvent]) stroke.push(point(sample))
          redraw(stroke)
        }}
        onPointerUp={() => {
          const stroke = current.current
          current.current = null
          if (stroke) onChange([...strokes, stroke])
        }}
        onPointerCancel={() => {
          current.current = null
          redraw()
        }}
        className="block h-44 w-full cursor-crosshair touch-none rounded-xl bg-[#fcfcfa] ring-1 ring-line"
      />
      {/* The line to sign on. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-8 bottom-10 border-b border-dashed border-[#b9c0b4]" />
      {strokes.length === 0 && (
        <p
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-[#8a929c]"
        >
          {t('drawHint')}
        </p>
      )}
    </div>
  )
}

function UploadPanel({
  image,
  error,
  onImage,
  onError,
}: {
  image: SignatureImage | null
  error: MessageKey | null
  onImage: (image: SignatureImage) => void
  onError: (error: MessageKey) => void
}) {
  const { t } = useLocale()
  const inputId = useId()
  const hintId = useId()

  return (
    <div className="flex flex-col gap-3">
      <div
        className={clsx(
          'grid h-44 place-items-center overflow-hidden rounded-xl ring-1 ring-line',
          // A checkerboard shows which parts of the image are transparent.
          image ? 'bg-[conic-gradient(#e9ece6_25%,#fcfcfa_0_50%,#e9ece6_0_75%,#fcfcfa_0)] bg-[length:16px_16px]' : 'bg-desk',
        )}
      >
        {image ? (
          <img src={image.url} alt={t('signaturePreview')} className="max-h-36 max-w-[90%] object-contain" />
        ) : (
          <ImageUp aria-hidden className="size-8 text-ink-muted opacity-60" />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={inputId}
          className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg px-4 text-sm font-medium text-accent ring-1 ring-inset ring-line transition hover:bg-accent-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
        >
          <ImageUp aria-hidden className="size-4" />
          {t('chooseImage')}
          <input
            id={inputId}
            type="file"
            accept="image/png"
            aria-describedby={hintId}
            className="sr-only"
            onChange={async (event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (!file) return
              try {
                onImage(await imageFileToSignature(file))
              } catch (failure) {
                onError(failure instanceof SignatureImageError && failure.reason === 'empty' ? 'imageEmpty' : 'imageUnreadable')
              }
            }}
          />
        </label>
        <p id={hintId} className="text-[13px] text-ink-muted">
          {t('uploadHint')}
        </p>
      </div>
      {error && (
        <p role="alert" className="text-[13px] text-danger">
          {t(error)}
        </p>
      )}
    </div>
  )
}
