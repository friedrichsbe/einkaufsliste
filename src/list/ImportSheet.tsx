import { useMemo, useState } from 'react'
import { feedback } from '../app/feedback'
import { useCategories, useLists, useSettings } from '../data/hooks'
import { addText } from '../data/items'
import { updateSettings } from '../data/settings'
import { categorize } from '../domain/categorize'
import { formatQty, parseEntry, splitLines } from '../domain/parse'
import { isShareHeader } from '../domain/share'
import { Sheet } from '../ui/Sheet'
import { useToast } from '../ui/toastContext'

interface Props {
  text: string | null
  onClose: () => void
}

/**
 * "Teilen an Korb" (ROADMAP Etappe 3 #4): text shared from another app (WhatsApp, a recipe, notes) is previewed line
 * by line with the recognised aisle; untick what you don't need, pick the list, add.
 */
export function ImportSheet({ text, onClose }: Props) {
  if (text === null) return null
  return <ImportForm key={text} text={text} onClose={onClose} />
}

function ImportForm({ text, onClose }: { text: string; onClose: () => void }) {
  const toast = useToast()
  const lists = useLists() ?? []
  const settings = useSettings()
  const categories = useCategories() ?? []
  const lines = useMemo(() => {
    const all = splitLines(text)
    return (all.length > 1 ? all.filter((l) => !isShareHeader(l)) : all).map((raw) => {
      const e = parseEntry(raw)
      return { raw, entry: e, categoryId: categorize(e.name) }
    })
  }, [text])
  // Chat lines like "Kannst du noch mitbringen:" or "Danke!" start unticked.
  const [off, setOff] = useState<Set<number>>(
    () => new Set(lines.flatMap((l, i) => (/[:?!]\s*$/.test(l.raw) && lines.length > 1 ? [i] : []))),
  )
  const [listId, setListId] = useState<string | null>(null)
  const target = listId ?? settings?.lastListId ?? lists[0]?.id
  const chosen = lines.filter((_, i) => !off.has(i))

  const add = async () => {
    if (!target || !chosen.length) return
    const r = await toast.guard(() => addText(target, chosen.map((l) => l.raw).join('\n')))
    if (!r) return
    feedback('add')
    await updateSettings({ lastListId: target })
    toast.show(`${r.length} Artikel hinzugefügt`)
    onClose()
  }

  return (
    <Sheet open title="Zur Liste hinzufügen" onClose={onClose}>
      {lines.length === 0 ? (
        <p className="about">In dem geteilten Text wurden keine Artikel gefunden.</p>
      ) : (
        <>
          <div className="menu-list import-list">
            {lines.map((l, i) => {
              const cat = categories.find((c) => c.id === l.categoryId)
              const on = !off.has(i)
              const q = formatQty(l.entry.qty, l.entry.unit)
              return (
                <button
                  key={i}
                  type="button"
                  className={`menu-item import-row${on ? '' : ' off'}`}
                  role="checkbox"
                  aria-checked={on}
                  onClick={() =>
                    setOff((s) => {
                      const next = new Set(s)
                      if (next.has(i)) next.delete(i)
                      else next.add(i)
                      return next
                    })
                  }
                >
                  <span className={`mini-check${on ? ' on' : ''}`} style={{ ['--c' as string]: cat?.color }} />
                  <span className="grow">{l.entry.name}</span>
                  {q && <span className="qty">{q}</span>}
                  <span className="meta">{cat?.name}</span>
                </button>
              )
            })}
          </div>
          {lists.length > 1 && (
            <div className="form-row" style={{ marginTop: 16 }}>
              <label className="label" htmlFor="import-list">
                Liste
              </label>
              <select id="import-list" className="field" value={target} onChange={(e) => setListId(e.target.value)}>
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="sheet-actions">
            <button type="button" className="btn ghost" onClick={onClose}>
              Abbrechen
            </button>
            <button type="button" className="btn primary" disabled={!chosen.length} onClick={() => void add()}>
              {chosen.length === 1 ? '1 Artikel hinzufügen' : `${chosen.length} Artikel hinzufügen`}
            </button>
          </div>
        </>
      )}
    </Sheet>
  )
}
