import { createContext, useContext } from 'react'
import type { Locale, MessageKey } from './messages'

export interface LocaleContextValue {
  locale: Locale
  dir: 'rtl' | 'ltr'
  toggleLocale(): void
  t(key: MessageKey, vars?: Record<string, string | number>): string
  /** Format a number with Western digits in both languages, so page numbers stay consistent. */
  formatNumber(value: number, options?: Intl.NumberFormatOptions): string
}

export const LocaleContext = createContext<LocaleContextValue | null>(null)

export function useLocale(): LocaleContextValue {
  const value = useContext(LocaleContext)
  if (!value) throw new Error('useLocale must be used inside <LocaleProvider>')
  return value
}
