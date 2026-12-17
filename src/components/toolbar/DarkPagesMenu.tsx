import { Contrast } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { useLocale } from '../../i18n/locale-context'
import type { MessageKey } from '../../i18n/messages'
import type { DarkPages } from '../../theme/page-colors'
import { useTheme } from '../../theme/theme-context'
import { IconButton } from '../ui/IconButton'

/** A miniature page in each look: paper, a blue heading and lines of text. */
const OPTIONS: Array<{ value: DarkPages; label: MessageKey; hint: MessageKey; page: string; heading: string }> = [
  { value: 'reading', label: 'darkReading', hint: 'darkReadingHint', page: 'bg-[#232933] text-[#d6dce4]', heading: 'bg-[#7da4cf]' },
  { value: 'paper', label: 'whitePaper', hint: 'whitePaperHint', page: 'bg-[#fcfcfa] text-[#1c2430]', heading: 'bg-[#2d5b8c]' },
]

/**
 * Chooses how PDF pages look in dark mode. A native popover: it closes on
 * Escape or a click outside, and the radios move with the arrow keys.
 */
export function DarkPagesMenu() {
  const { t } = useLocale()
  const { darkPages, setDarkPages } = useTheme()
  const popoverId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const popover = popoverRef.current
    if (!popover) return
    const place = (event: Event) => {
      if ((event as ToggleEvent).newState !== 'open') return
      // Hang the panel under the button, aligned with its inline end.
      const button = buttonRef.current?.getBoundingClientRect()
      if (!button) return
      const rtl = getComputedStyle(popover).direction === 'rtl'
      popover.style.top = `${button.bottom + 6}px`
      popover.style.insetInlineEnd = `${rtl ? button.left : window.innerWidth - button.right}px`
    }
    const focusChoice = (event: Event) => {
      if ((event as ToggleEvent).newState === 'open') {
        popover.querySelector<HTMLInputElement>('input:checked')?.focus()
      }
    }
    popover.addEventListener('beforetoggle', place)
    popover.addEventListener('toggle', focusChoice)
    return () => {
      popover.removeEventListener('beforetoggle', place)
      popover.removeEventListener('toggle', focusChoice)
    }
  }, [])

  return (
    <>
      <IconButton ref={buttonRef} label={t('pagesInDark')} popoverTarget={popoverId}>
        <Contrast aria-hidden />
      </IconButton>
      <div
        ref={popoverRef}
        id={popoverId}
        popover="auto"
        className="fixed inset-auto m-0 w-72 rounded-xl bg-chrome p-2 text-ink shadow-page ring-1 ring-line"
      >
        <fieldset>
          <legend className="px-2 pb-2 pt-1 text-[13px] font-semibold text-ink-muted">{t('pagesInDark')}</legend>
          {OPTIONS.map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-start gap-3 rounded-lg p-2 transition-colors hover:bg-desk has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name={popoverId}
                value={option.value}
                checked={darkPages === option.value}
                onChange={() => setDarkPages(option.value)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={`flex h-10 w-8 shrink-0 flex-col gap-[3px] rounded-[2px] px-1.5 pt-2 ring-1 ring-line ${option.page}`}
              >
                <span className={`h-[3px] w-3/4 rounded-full ${option.heading}`} />
                <span className="h-[2px] rounded-full bg-current opacity-70" />
                <span className="h-[2px] rounded-full bg-current opacity-70" />
                <span className="h-[2px] w-2/3 rounded-full bg-current opacity-70" />
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">{t(option.label)}</span>
                <span className="text-[13px] leading-snug text-ink-muted">{t(option.hint)}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </div>
    </>
  )
}
