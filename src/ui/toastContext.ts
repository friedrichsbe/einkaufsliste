import { createContext, useContext } from 'react'

export interface ToastOptions {
  kind?: 'info' | 'error'
  actionLabel?: string
  onAction?: () => void
  ms?: number
}

export interface ToastApi {
  show: (message: string, opts?: ToastOptions) => void
  /** Shows "Rückgängig" for 5 s. */
  undo: (message: string, onUndo: () => void) => void
  /** Runs an async action and turns a failure into an error toast. */
  guard: <T>(fn: () => Promise<T>) => Promise<T | undefined>
}

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const api = useContext(ToastContext)
  if (!api) throw new Error('useToast outside ToastProvider')
  return api
}
