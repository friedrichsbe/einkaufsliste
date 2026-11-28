import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { feedback } from '../app/feedback'
import { useCategories, useSettings, useTemplates } from '../data/hooks'
import {
  applyTemplate,
  deleteTemplate,
  removeAdded,
  renameTemplate,
  restoreTemplate,
  updateTemplateItems,
} from '../data/snapshots'
import { formatQty } from '../domain/parse'
import { IconBack, IconPencil, IconPlus, IconTemplate, IconTrash, IconX } from '../ui/icons'
import { useToast } from '../ui/toastContext'

/**
 * Vorlagen (ROADMAP Etappe 4 #20): saved sets of articles. Created from a list ("Als Vorlage speichern" in the list
 * sheet), inserted from the add bar's "Vorlagen" chips or from here.
 */
export function TemplatesPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const templates = useTemplates()
  const categories = useCategories() ?? []
  const settings = useSettings()
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  if (!templates) return null
  const color = (id?: string) => categories.find((c) => c.id === id)?.color

  const insert = async (id: string, name: string) => {
    const listId = settings?.lastListId
    if (!listId) return
    const r = await toast.guard(() => applyTemplate(listId, id))
    if (!r) return
    feedback('add')
    navigate('/')
    toast.undo(`„${name}“ eingefügt`, () => void removeAdded(r))
  }

  const remove = async (id: string) => {
    const t = await deleteTemplate(id)
    if (t) toast.undo(`Vorlage „${t.name}“ gelöscht`, () => void restoreTemplate(t))
  }

  return (
    <div className="page">
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="Zurück" onClick={() => navigate(-1)}>
          <IconBack />
        </button>
        <h1 className="page-title">Vorlagen</h1>
      </header>
      <main className="settings">
        {templates.length === 0 ? (
          <p className="empty-note">
            Noch keine Vorlagen. Tippe oben auf den Listennamen und wähle „Als Vorlage speichern“, z. B. für deinen
            Grundbedarf oder den Grillabend.
          </p>
        ) : (
          templates.map((t) => (
            <section key={t.id} className="card trip">
              {editing === t.id ? (
                <form
                  className="card-row pad inline-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    void renameTemplate(t.id, draft)
                    setEditing(null)
                  }}
                >
                  <input
                    className="field"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    autoFocus
                    aria-label="Name der Vorlage"
                  />
                  <button type="submit" className="btn primary">
                    OK
                  </button>
                </form>
              ) : (
                <div className="trip-head">
                  <IconTemplate />
                  <span className="grow">
                    <strong>{t.name}</strong>
                    <span className="sub">{t.items.length} Artikel</span>
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`${t.name} umbenennen`}
                    onClick={() => {
                      setEditing(t.id)
                      setDraft(t.name)
                    }}
                  >
                    <IconPencil />
                  </button>
                </div>
              )}
              <div className="trip-items">
                {t.items.map((e, i) => (
                  <span key={i} className="chip">
                    <span className="dot" style={{ ['--c' as string]: color(e.categoryId) }} />
                    {formatQty(e.qty, e.unit) ? `${formatQty(e.qty, e.unit)} ` : ''}
                    {e.name}
                    <button
                      type="button"
                      className="chip-x"
                      aria-label={`${e.name} aus der Vorlage entfernen`}
                      onClick={() =>
                        void updateTemplateItems(
                          t.id,
                          t.items.filter((_, k) => k !== i),
                        )
                      }
                    >
                      <IconX />
                    </button>
                  </span>
                ))}
              </div>
              <div className="trip-actions">
                <button type="button" className="btn danger small" onClick={() => void remove(t.id)}>
                  <IconTrash /> Löschen
                </button>
                <button type="button" className="btn primary small" onClick={() => void insert(t.id, t.name)}>
                  <IconPlus /> Auf die Liste
                </button>
              </div>
            </section>
          ))
        )}
      </main>
    </div>
  )
}
