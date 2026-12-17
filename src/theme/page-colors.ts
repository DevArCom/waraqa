import type { PageRenderOptions } from '../core/pdf/pdf-engine'
import type { Theme } from './theme-context'

/*
 * Paper and ink for rendered PDF pages. These must match --paper and --ink
 * in styles/index.css, so a page sits on the same paper colour as the UI.
 * (They're constants rather than read from CSS because pages re-render in
 * an effect that can run before the theme class changes on <html>.)
 */
const LIGHT_PAPER = '#fcfcfa'
const DARK_PAPER = '#232933'
const DARK_INK = '#d6dce4'

/**
 * In dark mode pages are recoloured by brightness: white paper becomes dark
 * paper and black text becomes light ink. The page is still drawn on white
 * first (no `background`), because the recolouring runs over the finished
 * bitmap and would turn a dark fill into ink.
 */
export function pageColorsFor(theme: Theme): Pick<PageRenderOptions, 'background' | 'colors'> {
  return theme === 'dark'
    ? { colors: { background: DARK_PAPER, foreground: DARK_INK } }
    : { background: LIGHT_PAPER }
}
