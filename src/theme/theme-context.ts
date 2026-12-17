import { createContext, useContext } from 'react'
import type { DarkPages } from './page-colors'

export type Theme = 'light' | 'dark'

export interface ThemeContextValue {
  theme: Theme
  toggleTheme(): void
  /** How PDF pages look while the theme is dark. */
  darkPages: DarkPages
  setDarkPages(value: DarkPages): void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext)
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>')
  return value
}
