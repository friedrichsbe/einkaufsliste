import { useEffect, useRef, type ReactNode } from 'react'
import { IconX } from './icons'

interface SheetProps {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
}

/**
 * Bottom sheet on a native <dialog>: focus trap, Esc and backdrop come for free. The Android back button closes the
 * top-most open dialog (see native/initNative.ts), which ends up in onClose as well.
 */
export function Sheet({ open, title, onClose, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose() // backdrop tap
      }}
    >
      {open && (
        <>
          <div className="sheet-grab" aria-hidden="true" />
          <div className="sheet-head">
            {/* Initial focus on the title, not the close button (no focus ring on open; screen readers start here). */}
            <h2 tabIndex={-1} autoFocus>
              {title}
            </h2>
            <button type="button" className="icon-btn" aria-label="Schließen" onClick={onClose}>
              <IconX />
            </button>
          </div>
          <div className="sheet-body">{children}</div>
        </>
      )}
    </dialog>
  )
}
