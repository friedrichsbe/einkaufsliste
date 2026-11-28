import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { db } from '../data/db'
import { useLists, useOpenCounts } from '../data/hooks'
import { saveTemplate } from '../data/snapshots'
import { createList, deleteList, renameList, restoreList } from '../data/lists'
import { markUsed, updateSettings } from '../data/settings'
import { IconCheckThin, IconHistory, IconPencil, IconPlus, IconTemplate, IconTrash } from '../ui/icons'
import { Sheet } from '../ui/Sheet'
import { useToast } from '../ui/toastContext'

interface Props {
  open: boolean
  activeId: string
  onClose: () => void
}

/** Switch, create, rename and delete lists (docs/DESIGN.md §5.4). */
export function ListsSheet({ open, activeId, onClose }: Props) {
  const toast = useToast()
  const lists = useLists() ?? []
  const counts = useOpenCounts()
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [creating, setCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  const navigate = useNavigate()
  const active = lists.find((l) => l.id === activeId)

  const close = () => {
    setEditing(null)
    setCreating(false)
    setSaving(false)
    onClose()
  }

  const saveAsTemplate = async () => {
    const items = await db.items.where({ listId: activeId }).toArray()
    if (!items.length) {
      toast.show('Die Liste ist leer – nichts zu speichern.')
      return
    }
    void markUsed('template')
    await toast.guard(() => saveTemplate(draft, items))
    toast.show(`Vorlage „${draft.trim() || 'Vorlage'}“ gespeichert · ${items.length} Artikel`)
    close()
  }

  const go = (path: string) => {
    close()
    navigate(path)
  }

  const select = (id: string) => {
    void updateSettings({ lastListId: id })
    close()
  }

  const remove = async (id: string) => {
    setEditing(null)
    const deleted = await toast.guard(() => deleteList(id))
    if (deleted) toast.undo(`„${deleted.list.name}“ gelöscht`, () => void restoreList(deleted))
  }

  return (
    <Sheet open={open} title="Listen" onClose={close}>
      <div className="menu-list">
        {lists.map((l) =>
          editing === l.id ? (
            <form
              key={l.id}
              className="inline-form"
              style={{ padding: '8px 20px' }}
              onSubmit={(e) => {
                e.preventDefault()
                void renameList(l.id, draft)
                setEditing(null)
              }}
            >
              <input
                className="field"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                autoFocus
                aria-label="Listenname"
              />
              <button type="button" className="icon-btn" aria-label="Liste löschen" onClick={() => void remove(l.id)}>
                <IconTrash />
              </button>
              <button type="submit" className="btn primary">
                OK
              </button>
            </form>
          ) : (
            <div key={l.id} className={`list-row${l.id === activeId ? ' active' : ''}`}>
              <button type="button" className="menu-item" onClick={() => select(l.id)}>
                <span>{l.name}</span>
                <span className="meta">{counts?.get(l.id) ?? 0}</span>
                <span className="check-mark" style={{ visibility: l.id === activeId ? 'visible' : 'hidden' }}>
                  <IconCheckThin />
                </span>
              </button>
              <button
                type="button"
                className="icon-btn"
                aria-label={`${l.name} bearbeiten`}
                onClick={() => {
                  setEditing(l.id)
                  setDraft(l.name)
                }}
              >
                <IconPencil />
              </button>
            </div>
          ),
        )}
        {creating ? (
          <form
            className="inline-form"
            style={{ padding: '8px 20px' }}
            onSubmit={(e) => {
              e.preventDefault()
              void createList(draft).then(close)
            }}
          >
            <input
              className="field"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="z. B. Drogerie"
              autoFocus
              aria-label="Name der neuen Liste"
            />
            <button type="submit" className="btn primary">
              Anlegen
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="menu-item"
            style={{ color: 'var(--accent-text)', fontWeight: 600 }}
            onClick={() => {
              setCreating(true)
              setEditing(null)
              setDraft('')
            }}
          >
            <IconPlus /> Neue Liste
          </button>
        )}
        <div className="menu-sep" />
        {saving ? (
          <form
            className="inline-form"
            style={{ padding: '8px 20px' }}
            onSubmit={(e) => {
              e.preventDefault()
              void saveAsTemplate()
            }}
          >
            <input
              className="field"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="z. B. Grundbedarf"
              autoFocus
              aria-label="Name der Vorlage"
            />
            <button type="submit" className="btn primary">
              Speichern
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="menu-item"
            onClick={() => {
              setSaving(true)
              setCreating(false)
              setEditing(null)
              setDraft(active?.name ?? '')
            }}
          >
            <IconTemplate /> „{active?.name}“ als Vorlage speichern
          </button>
        )}
        <button type="button" className="menu-item" onClick={() => go('/settings/vorlagen')}>
          <IconTemplate /> Vorlagen verwalten
        </button>
        <button type="button" className="menu-item" onClick={() => go('/verlauf')}>
          <IconHistory /> Einkaufsverlauf
        </button>
      </div>
    </Sheet>
  )
}
