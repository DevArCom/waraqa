import { createContext, useContext } from 'react'

export interface ConfirmOptions {
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  /** The confirming action loses work. */
  danger?: boolean
}

/** Asks the reader to confirm; resolves to true if they did. */
export type Confirm = (options: ConfirmOptions) => Promise<boolean>

export const ConfirmContext = createContext<Confirm | null>(null)

export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext)
  if (!confirm) throw new Error('useConfirm must be used inside <ConfirmProvider>')
  return confirm
}
