import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { LocaleContext, type LocaleContextValue } from './locale-context'
import { interpolate, localeDirection, messages, type Locale, type MessageKey } from './messages'

const STORAGE_KEY = 'waraqa.locale'

function initialLocale(): Locale {
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored === 'en' || stored === 'ar' ? stored : 'ar'
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(initialLocale)
  const dir = localeDirection[locale]

  useEffect(() => {
    // index.html sets these before first paint; keep them in step afterwards.
    document.documentElement.lang = locale
    document.documentElement.dir = dir
    localStorage.setItem(STORAGE_KEY, locale)
  }, [locale, dir])

  const toggleLocale = useCallback(() => setLocale((l) => (l === 'ar' ? 'en' : 'ar')), [])

  const value = useMemo<LocaleContextValue>(() => {
    const numberLocale = `${locale}-u-nu-latn`
    return {
      locale,
      dir,
      toggleLocale,
      t: (key: MessageKey, vars) => interpolate(messages[locale][key], vars),
      formatNumber: (n, options) => new Intl.NumberFormat(numberLocale, options).format(n),
    }
  }, [locale, dir, toggleLocale])

  return <LocaleContext value={value}>{children}</LocaleContext>
}
