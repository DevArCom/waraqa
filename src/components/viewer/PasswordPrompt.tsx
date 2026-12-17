import { Eye, EyeOff, LoaderCircle, LockKeyhole } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { PdfDocument } from '../../core/documents/types'
import { useLocale } from '../../i18n/locale-context'

interface PasswordPromptProps {
  document: PdfDocument
  checking: boolean
  wrongPassword: boolean
  onUnlock: (password: string) => void
  onClose: () => void
}

/** Asks for the password of a protected PDF, inside its tab. */
export function PasswordPrompt({ document, checking, wrongPassword, onUnlock, onClose }: PasswordPromptProps) {
  const { t } = useLocale()
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()
  const errorId = useId()

  // Focus the field when the prompt appears, and select what was typed
  // after a wrong password so it can be typed again straight away.
  useEffect(() => {
    if (checking) return
    inputRef.current?.focus()
    if (wrongPassword) inputRef.current?.select()
  }, [checking, wrongPassword])

  return (
    <form
      aria-busy={checking}
      onSubmit={(event) => {
        event.preventDefault()
        if (password && !checking) onUnlock(password)
      }}
      className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center"
    >
      <LockKeyhole aria-hidden strokeWidth={1.5} className="mb-2 size-9 text-accent" />
      <p dir="auto" className="max-w-md truncate text-sm text-ink-muted">
        {document.name}
      </p>
      <h2 className="text-lg font-semibold text-ink">{t('lockedTitle')}</h2>
      <p className="max-w-sm text-balance text-[15px] leading-relaxed text-ink-muted">{t('lockedBody')}</p>

      <div className="mt-3 flex w-full max-w-xs flex-col gap-1.5 text-start">
        <label htmlFor={inputId} className="text-[13px] font-medium text-ink">
          {t('password')}
        </label>
        <div
          className={`flex h-11 items-center rounded-lg bg-paper ps-3 pe-1 ring-1 ring-inset focus-within:ring-2 ${
            wrongPassword ? 'ring-danger focus-within:ring-danger' : 'ring-line focus-within:ring-accent'
          }`}
        >
          <input
            ref={inputRef}
            id={inputId}
            type={visible ? 'text' : 'password'}
            dir="auto"
            value={password}
            readOnly={checking}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-invalid={wrongPassword}
            aria-describedby={wrongPassword ? errorId : undefined}
            onChange={(event) => setPassword(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[15px] text-ink outline-none"
          />
          <button
            type="button"
            aria-controls={inputId}
            aria-pressed={visible}
            aria-label={visible ? t('hidePassword') : t('showPassword')}
            title={visible ? t('hidePassword') : t('showPassword')}
            onClick={() => setVisible((value) => !value)}
            className="grid size-9 shrink-0 place-items-center rounded-md text-ink-muted transition-colors hover:bg-accent-soft hover:text-accent"
          >
            {visible ? <EyeOff aria-hidden className="size-[18px]" /> : <Eye aria-hidden className="size-[18px]" />}
          </button>
        </div>
        {wrongPassword && (
          <p id={errorId} role="alert" className="text-[13px] leading-snug text-danger">
            {t('wrongPassword')}
          </p>
        )}
      </div>

      <div className="mt-4 flex w-full max-w-xs gap-2">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-10 flex-1 items-center justify-center rounded-lg px-4 font-medium text-accent ring-1 ring-inset ring-line transition-colors hover:bg-accent-soft"
        >
          {t('closeFile')}
        </button>
        <button
          type="submit"
          disabled={!password || checking}
          className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-4 font-medium text-on-accent transition enabled:hover:brightness-110 disabled:opacity-50"
        >
          {checking && <LoaderCircle aria-hidden className="size-4 animate-spin" />}
          {checking ? t('checkingPassword') : t('unlock')}
        </button>
      </div>
    </form>
  )
}
