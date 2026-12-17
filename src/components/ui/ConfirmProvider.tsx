import { useCallback, useState, type ReactNode } from 'react'
import { ConfirmContext, type ConfirmOptions } from './confirm-context'
import { DialogButton, Modal } from './Modal'

interface Request {
  options: ConfirmOptions
  resolve: (confirmed: boolean) => void
}

/** Provides useConfirm(): an in-app confirmation dialog in the app's language and theme. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null)

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        setRequest((pending) => {
          // A newer question replaces one still open, which counts as cancelled.
          pending?.resolve(false)
          return { options, resolve }
        })
      }),
    [],
  )

  const answer = (confirmed: boolean) => {
    request?.resolve(confirmed)
    setRequest(null)
  }

  return (
    <ConfirmContext value={confirm}>
      {children}
      {request && (
        <Modal
          alert
          title={request.options.title}
          onClose={() => answer(false)}
          footer={
            <>
              {/* The safe choice comes first and takes the focus. */}
              <DialogButton autoFocus onClick={() => answer(false)}>
                {request.options.cancelLabel}
              </DialogButton>
              <DialogButton tone={request.options.danger ? 'danger' : 'primary'} onClick={() => answer(true)}>
                {request.options.confirmLabel}
              </DialogButton>
            </>
          }
        >
          <p className="text-[15px] leading-relaxed text-ink-muted">{request.options.body}</p>
        </Modal>
      )}
    </ConfirmContext>
  )
}
