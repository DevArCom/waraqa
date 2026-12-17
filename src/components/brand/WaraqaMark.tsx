import clsx from 'clsx'

/** Waraqa mark: a sheet with a folded corner. The fold sits on the inline-end side. */
export function WaraqaMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      className={clsx('shrink-0 text-accent rtl:-scale-x-100', className)}
    >
      <path
        d="M7 3h13l7 7v17a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"
        fill="var(--paper)"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M20 3v5a2 2 0 0 0 2 2h5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M10 15h12M10 19h12M10 23h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
