/*
 * Colours of PDF pages. These must match --paper and --ink in
 * styles/index.css, so a page sits on the same paper as the UI.
 */
export const PAGE_PAPER = '#fcfcfa'
const DARK_PAPER = '#232933'
const DARK_INK = '#d6dce4'

/** How pages look in dark mode. */
export type DarkPages =
  /** Recoloured to the dark paper and ink, keeping each colour's hue. */
  | 'reading'
  /** Left in their own colours, as printed. */
  | 'paper'

export const DARK_READING_FILTER_ID = 'waraqa-dark-reading'

/** SVG's hueRotate matrix for 180° (cos = -1, sin = 0). Each row sums to 1. */
const HUE_ROTATE_180 = [
  [-0.574, 1.43, 0.144],
  [0.426, 0.43, 0.144],
  [0.426, 1.43, -0.856],
]

function channels(hex: string): number[] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [value >> 16, (value >> 8) & 255, value & 255].map((channel) => channel / 255)
}

/**
 * The colour matrix behind dark reading. It inverts the page, rotates hues
 * by 180° so every colour keeps its hue (blue stays blue, only lighter or
 * darker), then scales each channel so the page's paper lands exactly on
 * the dark paper and black text on the dark ink. All three steps are
 * linear, so they fold into one matrix, which the browser applies to the
 * drawn page on the GPU.
 */
export function darkReadingMatrix(): string {
  const paper = channels(PAGE_PAPER)
  const darkPaper = channels(DARK_PAPER)
  const ink = channels(DARK_INK)
  // Inverted and rotated, a colour x becomes 1 - Hx. Choose per channel
  // out = ink - s·(Hx): black (x = 0) gives the ink, and s makes the paper
  // give the dark paper.
  const rows = HUE_ROTATE_180.map((row, c) => {
    const rotatedPaper = row.reduce((sum, weight, j) => sum + weight * paper[j], 0)
    const s = (ink[c] - darkPaper[c]) / rotatedPaper
    return [...row.map((weight) => -s * weight), 0, ink[c]]
  })
  return [...rows, [0, 0, 0, 1, 0]]
    .flat()
    .map((n) => Number(n.toFixed(4)))
    .join(' ')
}
