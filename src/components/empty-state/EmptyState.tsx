import clsx from 'clsx'
import { FolderOpen } from 'lucide-react'
import { useLocale } from '../../i18n/locale-context'
import { isApplePlatform } from '../../lib/format'
import { WaraqaMark } from '../brand/WaraqaMark'

interface EmptyStateProps {
  /** A file is being dragged over the window. */
  dragging: boolean
  onOpen: () => void
  onOpenSamples: () => void
}

export function EmptyState({ dragging, onOpen, onOpenSamples }: EmptyStateProps) {
  const { t } = useLocale()
  const shortcut = isApplePlatform ? '⌘ O' : 'Ctrl O'

  return (
    <main className="relative flex flex-1 flex-col items-center justify-center overflow-auto px-6 pb-16 pt-10">
      {/* Pointer shortcut only; the button below is the accessible way to open a file. */}
      <div aria-hidden onClick={onOpen} className="group cursor-pointer">
        <DropSheet dragging={dragging} />
      </div>

      <h1 className="mt-10 text-balance text-center text-2xl font-semibold text-ink">
        {dragging ? t('dropToOpen') : t('emptyTitle')}
      </h1>
      <p className="mt-3 max-w-sm text-balance text-center text-[15px] leading-relaxed text-ink-muted">
        {t('emptyBody')}
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex h-11 items-center gap-2.5 rounded-lg bg-accent pe-3 ps-4 font-medium text-on-accent shadow-sm transition hover:brightness-110 active:translate-y-px"
        >
          <FolderOpen aria-hidden className="size-[18px]" />
          {t('openPdf')}
          <kbd
            dir="ltr"
            className="ms-1 rounded bg-on-accent/15 px-1.5 py-0.5 font-ui text-[11px] font-normal tabular-nums"
          >
            {shortcut}
          </kbd>
        </button>
        <button
          type="button"
          onClick={onOpenSamples}
          className="inline-flex h-11 items-center rounded-lg px-4 font-medium text-accent ring-1 ring-inset ring-line transition-colors hover:bg-accent-soft"
        >
          {t('openSamples')}
        </button>
      </div>

      <footer className="absolute inset-x-0 bottom-5 flex items-center justify-center gap-2 text-xs text-ink-muted">
        <WaraqaMark className="size-4" />
        {t('madeBy')}
      </footer>
    </main>
  )
}

const SHEET =
  'M14 4H112L150 42V186A4 4 0 0 1 146 190H14A4 4 0 0 1 10 186V8A4 4 0 0 1 14 4Z'
const FOLD = 'M112 4V38A4 4 0 0 0 116 42H150Z'
const TEXT_LINES: Array<[y: number, width: number]> = [
  [64, 116], [74, 116], [84, 92],
  [102, 116], [112, 116], [122, 108], [132, 58],
  [150, 116], [160, 84],
]

/**
 * A sheet of paper with a folded corner. While a file is dragged over the
 * window it lifts off the desk, leaving a dashed outline where it will land.
 * Drawn with the fold on the right and mirrored in RTL, so the fold always
 * sits on the inline-end side.
 */
function DropSheet({ dragging }: { dragging: boolean }) {
  return (
    <svg viewBox="0 0 160 204" className="w-36 overflow-visible sm:w-40 rtl:-scale-x-100">
      <path
        d={SHEET}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="1.5"
        strokeDasharray="6 5"
        className={clsx('transition-opacity duration-300', dragging ? 'opacity-100' : 'opacity-0')}
      />
      <ellipse
        cx="80"
        cy="198"
        rx="60"
        ry="5"
        fill="var(--ink)"
        className={clsx(
          'origin-center transition-[opacity,scale] duration-300 [transform-box:fill-box]',
          dragging ? 'scale-x-110 opacity-5' : 'opacity-10',
        )}
      />
      <g
        className={clsx(
          'origin-center transition-[translate,rotate] duration-300 ease-out [transform-box:fill-box]',
          dragging ? '-translate-y-4 -rotate-3' : 'group-hover:-translate-y-1',
        )}
      >
        <path d={SHEET} fill="var(--paper)" stroke="var(--line)" strokeWidth="1.5" />
        <path d={FOLD} fill="var(--desk)" stroke="var(--line)" strokeWidth="1.5" strokeLinejoin="round" />
        <rect x="22" y="46" width="64" height="7" rx="3.5" fill="var(--accent)" />
        {TEXT_LINES.map(([y, width]) => (
          <rect key={y} x="22" y={y} width={width} height="4" rx="2" fill="var(--ink)" opacity="0.16" />
        ))}
      </g>
    </svg>
  )
}
