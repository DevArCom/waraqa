import type { MessageKey } from '../../i18n/messages'

/*
 * Highlight and note colours: calm tints that sit with Waraqa's lapis and
 * saffron. Each has a paper value, used on light pages and written into the
 * saved PDF, and a dark-page value set in styles/index.css (--mark-*).
 */

export const MARK_COLORS = ['saffron', 'sage', 'lapis', 'rose'] as const
export type MarkColor = (typeof MARK_COLORS)[number]

export const DEFAULT_MARK_COLOR: MarkColor = 'saffron'

/** On paper. Must match the :root --mark-* values in styles/index.css. */
export const MARK_PAPER_HEX: Record<MarkColor, string> = {
  saffron: '#f2c94c',
  sage: '#a9d6a0',
  lapis: '#a6c6ea',
  rose: '#f2adbb',
}

export const MARK_LABEL: Record<MarkColor, MessageKey> = {
  saffron: 'colorSaffron',
  sage: 'colorSage',
  lapis: 'colorLapis',
  rose: 'colorRose',
}

/** The colour as 0–1 RGB channels, as PDF colour operators take them. */
export function markRgb(color: MarkColor): [number, number, number] {
  const value = Number.parseInt(MARK_PAPER_HEX[color].slice(1), 16)
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
}
