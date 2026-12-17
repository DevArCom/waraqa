import clsx from 'clsx'
import type { ButtonHTMLAttributes, Ref } from 'react'

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Accessible name; also shown as the native tooltip. */
  label: string
  /** For toggles: renders aria-pressed and the pressed style. */
  pressed?: boolean
  ref?: Ref<HTMLButtonElement>
}

export function IconButton({ label, pressed, className, children, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={clsx(
        'inline-grid size-8 shrink-0 place-items-center rounded-md transition-colors',
        'disabled:pointer-events-none disabled:opacity-35 [&_svg]:size-[18px]',
        pressed
          ? 'bg-accent-soft text-accent'
          : 'text-ink-muted hover:bg-desk hover:text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function ToolbarSeparator() {
  return <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-line" />
}
