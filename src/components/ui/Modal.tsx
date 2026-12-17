import clsx from 'clsx'
import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { useLocale } from '../../i18n/locale-context'

interface ModalProps {
  title: string
  onClose: () => void
  children: ReactNode
  /** Buttons along the bottom edge. */
  footer?: ReactNode
  /** Asks to confirm something: Escape still cancels, but the backdrop doesn't. */
  alert?: boolean
  className?: string
}

/**
 * A modal dialog on the native <dialog> element: the browser traps focus,
 * makes the rest of the page inert, and closes it on Escape.
 */
export function Modal({ title, onClose, children, footer, alert = false, className }: ModalProps) {
  const { t } = useLocale()
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      role={alert ? 'alertdialog' : 'dialog'}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // Escape: let React decide when the dialog goes, not the browser.
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (!alert && event.target === event.currentTarget) onClose()
      }}
      className={clsx(
        'm-auto max-h-[calc(100dvh-2rem)] w-[min(100%-2rem,28rem)] overflow-hidden rounded-2xl bg-chrome p-0 text-ink shadow-page ring-1 ring-line',
        'backdrop:bg-ink/40 backdrop:backdrop-blur-[1px]',
        className,
      )}
    >
      <div className="flex max-h-[inherit] flex-col">
        <div className="flex items-center gap-2 px-5 pb-1 pt-4">
          <h2 id={titleId} className="min-w-0 flex-1 text-base font-semibold leading-snug">
            {title}
          </h2>
          {!alert && (
            <button
              type="button"
              aria-label={t('closeDialog')}
              title={t('closeDialog')}
              onClick={onClose}
              className="-me-2 grid size-8 shrink-0 place-items-center rounded-md text-ink-muted transition-colors hover:bg-desk hover:text-ink"
            >
              <X aria-hidden className="size-[18px]" />
            </button>
          )}
        </div>
        <div className="min-h-0 overflow-y-auto px-5 pb-4 pt-2">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </dialog>
  )
}

type ButtonTone = 'primary' | 'secondary' | 'danger'

const TONES: Record<ButtonTone, string> = {
  primary: 'bg-accent text-on-accent enabled:hover:brightness-110',
  secondary: 'text-accent ring-1 ring-inset ring-line enabled:hover:bg-accent-soft',
  danger: 'bg-danger text-paper enabled:hover:brightness-110',
}

/** A dialog button: one primary action, secondary ones beside it. */
export function DialogButton({
  tone = 'secondary',
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: ButtonTone }) {
  return (
    <button
      type="button"
      className={clsx(
        'inline-flex h-9 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition disabled:opacity-50',
        TONES[tone],
        className,
      )}
      {...rest}
    />
  )
}
