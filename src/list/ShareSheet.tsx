import { useState } from 'react'
import { shareText } from '../app/platform'
import { markUsed } from '../data/settings'
import { listToText } from '../domain/share'
import type { Category, Item, ShoppingList } from '../domain/types'
import { IconShare } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { useToast } from '../ui/toastContext'

interface Props {
  open: boolean
  list: ShoppingList
  items: Item[]
  categories: Category[]
  onClose: () => void
}

/** Share the list as text (WhatsApp, SMS, mail …): open items only or with the basket, with a live preview. */
export function ShareSheet({ open, list, items, categories, onClose }: Props) {
  const toast = useToast()
  const [includeDone, setIncludeDone] = useState(false)
  const hasDone = items.some((i) => i.checkedAt !== null)
  const text = listToText(list.name, items, categories, { includeDone: includeDone && hasDone })

  const share = async () => {
    void markUsed('share')
    const outcome = await toast.guard(() => shareText(list.name, text))
    if (outcome === 'copied') toast.show('Liste in die Zwischenablage kopiert')
    if (outcome && outcome !== 'cancelled') onClose()
  }

  return (
    <Sheet open={open} title="Liste teilen" onClose={onClose}>
      {hasDone && (
        <div className="segmented share-choice" role="group" aria-label="Was teilen">
          <button type="button" aria-pressed={!includeDone} onClick={() => setIncludeDone(false)}>
            Nur offene
          </button>
          <button type="button" aria-pressed={includeDone} onClick={() => setIncludeDone(true)}>
            Mit Erledigtem
          </button>
        </div>
      )}
      <pre className="share-preview">{text}</pre>
      <div className="sheet-actions">
        <button type="button" className="btn ghost" onClick={onClose}>
          Abbrechen
        </button>
        <button type="button" className="btn primary" onClick={() => void share()}>
          <IconShare /> Teilen …
        </button>
      </div>
    </Sheet>
  )
}
