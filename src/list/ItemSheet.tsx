import { useState } from 'react'
import { deleteItem, restoreItems, updateItem } from '../data/items'
import { formatQty, UNITS } from '../domain/parse'
import type { Category, Item } from '../domain/types'
import { IconMinus, IconPlus, IconTrash } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { useToast } from '../ui/toastContext'

interface Props {
  item: Item | undefined
  categories: Category[]
  onClose: () => void
}

/** Sensible step per unit: 100 g, ½ l, one piece … */
function stepFor(unit?: string) {
  if (unit === 'g' || unit === 'ml') return 100
  if (unit === 'kg' || unit === 'l') return 0.5
  return 1
}

function parseNumber(raw: string): number | undefined {
  const n = Number(raw.replace(',', '.').trim())
  return raw.trim() && Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : undefined
}

/** Edit an item (docs/DESIGN.md §5.3). Quantity, unit and category save instantly; text fields on close. */
export function ItemSheet({ item, categories, onClose }: Props) {
  if (!item) return null
  // Keyed: opening another item starts with fresh form state (live updates of the same item keep the drafts).
  return <ItemForm key={item.id} item={item} categories={categories} onClose={onClose} />
}

function ItemForm({ item, categories, onClose }: Props & { item: Item }) {
  const toast = useToast()
  const [name, setName] = useState(item.name)
  const [note, setNote] = useState(item.note ?? '')
  const [qtyText, setQtyText] = useState(item.qty !== undefined ? formatQty(item.qty) : '')

  const commitText = () => {
    const patch: Parameters<typeof updateItem>[1] = {}
    if (name.trim() && name.trim() !== item.name) patch.name = name
    if (note.trim() !== (item.note ?? '')) patch.note = note.trim() || undefined
    if (Object.keys(patch).length) void toast.guard(() => updateItem(item.id, patch))
  }

  const close = () => {
    commitText()
    onClose()
  }

  const setQty = (qty: number | undefined) => {
    setQtyText(qty !== undefined ? formatQty(qty) : '')
    void updateItem(item.id, qty === undefined ? { qty: undefined } : { qty })
  }

  const step = stepFor(item.unit)
  const current = item.qty
  const dec = () => {
    if (current === undefined) return
    const next = Math.round((current - step) * 100) / 100
    setQty(next > 0 ? next : undefined)
  }
  const inc = () => setQty(current === undefined ? (step === 1 ? 2 : step) : Math.round((current + step) * 100) / 100)

  const remove = async () => {
    onClose()
    const removed = await deleteItem(item.id)
    if (removed) toast.undo(`„${removed.name}“ gelöscht`, () => void restoreItems([removed]))
  }

  return (
    <Sheet open title="Artikel" onClose={close}>
      <div className="form-row">
        <label className="label" htmlFor="item-name">
          Name
        </label>
        <input
          id="item-name"
          className="field"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitText}
          autoComplete="off"
        />
      </div>

      <div className="form-row">
        <span className="label">Menge</span>
        <div className="qty-row">
          <div className="stepper">
            <button
              type="button"
              className="icon-btn"
              aria-label="Weniger"
              onClick={dec}
              disabled={current === undefined}
            >
              <IconMinus />
            </button>
            <input
              aria-label="Menge"
              inputMode="decimal"
              value={qtyText}
              placeholder="–"
              onChange={(e) => setQtyText(e.target.value)}
              onBlur={() => setQty(parseNumber(qtyText))}
            />
            <button type="button" className="icon-btn" aria-label="Mehr" onClick={inc}>
              <IconPlus />
            </button>
          </div>
          <select
            className="field"
            aria-label="Einheit"
            value={item.unit ?? ''}
            onChange={(e) => void updateItem(item.id, { unit: e.target.value || undefined })}
          >
            <option value="">Stück</option>
            {UNITS.filter((u) => u !== 'Stk').map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="form-row">
        <span className="label">Kategorie</span>
        <div className="chips" style={{ padding: 0 }} role="radiogroup" aria-label="Kategorie">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={c.id === item.categoryId}
              className={`chip${c.id === item.categoryId ? ' active' : ''}`}
              onClick={() => void toast.guard(() => updateItem(item.id, { categoryId: c.id }))}
            >
              <span className="dot" style={{ ['--c' as string]: c.color }} />
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="form-row">
        <label className="label" htmlFor="item-note">
          Notiz
        </label>
        <input
          id="item-note"
          className="field"
          value={note}
          placeholder="z. B. Bio, laktosefrei, die große Packung"
          onChange={(e) => setNote(e.target.value)}
          onBlur={commitText}
          autoComplete="off"
        />
      </div>

      <div className="sheet-actions">
        <button type="button" className="btn danger" onClick={() => void remove()}>
          <IconTrash /> Löschen
        </button>
        <button type="button" className="btn primary" onClick={close}>
          Fertig
        </button>
      </div>
    </Sheet>
  )
}
