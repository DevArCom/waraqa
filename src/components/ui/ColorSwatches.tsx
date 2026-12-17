import clsx from 'clsx'
import { useId } from 'react'
import { MARK_COLORS, MARK_LABEL, MARK_PAPER_HEX, type MarkColor } from '../../core/edits/colors'
import { useLocale } from '../../i18n/locale-context'

interface ColorSwatchesProps {
  value: MarkColor
  onChange: (color: MarkColor) => void
  className?: string
}

/** The four highlight colours as a radio group: arrow keys move between them. */
export function ColorSwatches({ value, onChange, className }: ColorSwatchesProps) {
  const { t } = useLocale()
  const name = useId()

  return (
    <fieldset className={clsx('flex items-center gap-1', className)}>
      <legend className="sr-only">{t('markColor')}</legend>
      {MARK_COLORS.map((color) => (
        <label key={color} title={t(MARK_LABEL[color])} className="grid size-7 cursor-pointer place-items-center">
          <input
            type="radio"
            name={name}
            value={color}
            checked={value === color}
            onChange={() => onChange(color)}
            aria-label={t(MARK_LABEL[color])}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className={clsx(
              'size-5 rounded-full ring-1 ring-black/15 transition-[box-shadow,transform]',
              'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
              value === color ? 'scale-110 shadow-[0_0_0_2px_var(--chrome),0_0_0_4px_var(--ink-muted)]' : 'hover:scale-110',
            )}
            style={{ background: MARK_PAPER_HEX[color] }}
          />
        </label>
      ))}
    </fieldset>
  )
}
