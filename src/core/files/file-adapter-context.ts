import { createContext, useContext } from 'react'
import type { FileAdapter } from './file-adapter'

export const FileAdapterContext = createContext<FileAdapter | null>(null)

export function useFileAdapter(): FileAdapter {
  const adapter = useContext(FileAdapterContext)
  if (!adapter) throw new Error('useFileAdapter must be used inside <FileAdapterContext>')
  return adapter
}
