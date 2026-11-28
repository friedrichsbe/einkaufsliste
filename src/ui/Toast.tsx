import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { ToastContext, type ToastApi } from './toastContext'

interface ToastItem {
  id: number
  message: string
  kind: 'info' | 'error'
  actionLabel?: string
  onAction?: () => void
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const nextId = useRef(1)
  // The list screen has the add bar at the bottom; toasts sit above it there.
  const onList = useLocation().pathname === '/'

  const dismiss = useCallback((id: number) => setItems((xs) => xs.filter((x) => x.id !== id)), [])

  const show = useCallback<ToastApi['show']>(
    (message, opts = {}) => {
      const id = nextId.current++
      // Only the newest toast is shown: a fresh undo replaces the previous one.
      setItems([{ id, message, kind: opts.kind ?? 'info', actionLabel: opts.actionLabel, onAction: opts.onAction }])
      window.setTimeout(() => dismiss(id), opts.ms ?? (opts.kind === 'error' ? 7000 : 4000))
    },
    [dismiss],
  )

  const undo = useCallback<ToastApi['undo']>(
    (message, onUndo) => show(message, { actionLabel: 'Rückgängig', onAction: onUndo, ms: 5000 }),
    [show],
  )

  const guard = useCallback<ToastApi['guard']>(
    async (fn) => {
      try {
        return await fn()
      } catch (err) {
        console.error(err)
        show(err instanceof Error ? err.message : String(err), { kind: 'error' })
        return undefined
      }
    },
    [show],
  )

  const api = useMemo(() => ({ show, undo, guard }), [show, undo, guard])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className={`toasts${onList ? '' : ' no-bar'}`} role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast${t.kind === 'error' ? ' error' : ''}`}>
            <span>{t.message}</span>
            {t.actionLabel && (
              <button
                type="button"
                onClick={() => {
                  t.onAction?.()
                  dismiss(t.id)
                }}
              >
                {t.actionLabel}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
