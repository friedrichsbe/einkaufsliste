import { useState } from 'react'
import { useLists, useOpenCounts } from '../data/hooks'
import { createList, deleteList, renameList, restoreList } from '../data/lists'
import { updateSettings } from '../data/settings'
import { IconCheckThin, IconPencil, IconPlus, IconTrash } from '../ui/icons'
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

  const close = () => {
    setEditing(null)
    setCreating(false)
    onClose()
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
      </div>
    </Sheet>
  )
}
