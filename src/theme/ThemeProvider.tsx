import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { DarkPages } from './page-colors'
import { ThemeContext, type Theme } from './theme-context'

const STORAGE_KEY = 'waraqa.theme'
const DARK_PAGES_KEY = 'waraqa.darkPages'

function initialTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === 'light' || stored === 'dark') return stored
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function initialDarkPages(): DarkPages {
  return localStorage.getItem(DARK_PAGES_KEY) === 'paper' ? 'paper' : 'reading'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const [darkPages, setDarkPagesState] = useState<DarkPages>(initialDarkPages)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  // Read by the page styles in styles/index.css.
  useEffect(() => {
    document.documentElement.dataset.darkPages = darkPages
  }, [darkPages])

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark'
    // Only an explicit choice is stored; until then the app follows the system.
    localStorage.setItem(STORAGE_KEY, next)
    setTheme(next)
  }, [theme])

  const setDarkPages = useCallback((value: DarkPages) => {
    localStorage.setItem(DARK_PAGES_KEY, value)
    setDarkPagesState(value)
  }, [])

  const value = useMemo(
    () => ({ theme, toggleTheme, darkPages, setDarkPages }),
    [theme, toggleTheme, darkPages, setDarkPages],
  )
  return <ThemeContext value={value}>{children}</ThemeContext>
}
