import { DARK_READING_FILTER_ID, darkReadingMatrix } from './page-colors'

const MATRIX = darkReadingMatrix()

/**
 * SVG filters used by page canvases (referenced from CSS). Kept in the
 * document rather than hidden with `display: none`, which some engines
 * treat as removing the filter too.
 */
export function PageFilters() {
  return (
    <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
      <filter id={DARK_READING_FILTER_ID} colorInterpolationFilters="sRGB">
        <feColorMatrix type="matrix" values={MATRIX} />
      </filter>
    </svg>
  )
}
