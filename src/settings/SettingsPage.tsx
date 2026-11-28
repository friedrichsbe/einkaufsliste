import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { feedback, setFeedbackPrefs } from '../app/feedback'
import { saveFile } from '../app/platform'
import { addCategory, deleteCategory, moveCategory, renameCategory } from '../data/categories'
import { useCategories, useProducts, useSettings } from '../data/hooks'
import { updateSettings } from '../data/settings'
import type { Theme } from '../domain/types'
import {
  IconBack,
  IconChevronDown,
  IconChevronRight,
  IconChevronUp,
  IconDownload,
  IconPlus,
  IconTrash,
  IconUpload,
} from '../ui/icons'
import { useToast } from '../ui/toastContext'

function Toggle({
  label,
  sub,
  on,
  onChange,
}: {
  label: string
  sub: string
  on: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      className="card-row link toggle"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
    >
      <span className="grow">
        {label}
        <span className="sub">{sub}</span>
      </span>
      <span className="switch" aria-checked={on} aria-hidden="true" />
    </button>
  )
}

const THEMES: Array<{ id: Theme; label: string }> = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Hell' },
  { id: 'dark', label: 'Dunkel' },
]

export function SettingsPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const settings = useSettings()
  const categories = useCategories() ?? []
  const products = useProducts() ?? []
  const fileInput = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [adding, setAdding] = useState(false)

  if (!settings) return null

  // The backup module (with its validation library) loads only when it is used.
  const doExport = async () => {
    const ok = await toast.guard(async () => {
      const { backupFilename, exportBackup } = await import('../data/backup')
      const data = await exportBackup()
      return saveFile(backupFilename(), new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    })
    if (ok) toast.show('Backup erstellt')
  }

  const doImport = async (file: File) => {
    if (!confirm('Alle aktuellen Listen und Einstellungen werden durch das Backup ersetzt. Fortfahren?')) return
    const ok = await toast.guard(async () => {
      const { importBackup } = await import('../data/backup')
      await importBackup(await file.text())
      return true
    })
    if (ok) toast.show('Backup wiederhergestellt')
  }

  const saveCategory = (id: string) => {
    void renameCategory(id, draft)
    setEditing(null)
  }

  return (
    <div className="page">
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="Zurück" onClick={() => navigate('/')}>
          <IconBack />
        </button>
        <h1 className="page-title">Einstellungen</h1>
      </header>

      <main className="settings">
        <h2 className="card-title">Darstellung</h2>
        <div className="card">
          <div className="card-row pad">
            <div className="segmented" role="group" aria-label="Farbschema">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={settings.theme === t.id}
                  onClick={() => void updateSettings({ theme: t.id })}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <Toggle
            label="Weniger Animationen"
            sub="Kein Konfetti, keine Partikel, nichts gleitet"
            on={settings.reducedMotion}
            onChange={(v) => void updateSettings({ reducedMotion: v })}
          />
          <Toggle
            label="Haptik"
            sub="Leichtes Vibrieren beim Abhaken, Hinzufügen, Löschen"
            on={settings.haptics}
            onChange={(v) => {
              void updateSettings({ haptics: v })
              if (v) navigator.vibrate?.(12)
            }}
          />
          <Toggle
            label="Töne"
            sub="Dezentes Plopp und Klick"
            on={settings.sounds}
            onChange={(v) => {
              void updateSettings({ sounds: v })
              if (v) {
                setFeedbackPrefs({ reducedMotion: settings.reducedMotion, haptics: false, sounds: true })
                feedback('add')
              }
            }}
          />
          <Toggle
            label="Tipps anzeigen"
            sub="Wechselnde Hinweise unter dem Korb"
            on={settings.tips}
            onChange={(v) => void updateSettings({ tips: v })}
          />
        </div>

        <h2 className="card-title">Kategorien · Reihenfolge im Laden</h2>
        <div className="card">
          {categories.map((c, i) =>
            editing === c.id ? (
              <form
                key={c.id}
                className="card-row pad inline-form"
                onSubmit={(e) => {
                  e.preventDefault()
                  saveCategory(c.id)
                }}
              >
                <input
                  className="field"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  autoFocus
                  aria-label="Kategoriename"
                />
                {!c.builtin && (
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Kategorie löschen"
                    onClick={() => {
                      setEditing(null)
                      void deleteCategory(c.id)
                      toast.show(`„${c.name}“ gelöscht – Artikel sind jetzt unter Sonstiges`)
                    }}
                  >
                    <IconTrash />
                  </button>
                )}
                <button type="submit" className="btn primary">
                  OK
                </button>
              </form>
            ) : (
              <div key={c.id} className="card-row">
                <span className="dot" style={{ ['--c' as string]: c.color }} />
                <button
                  type="button"
                  className="grow"
                  onClick={() => {
                    setEditing(c.id)
                    setDraft(c.name)
                  }}
                >
                  {c.name}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`${c.name} nach oben`}
                  disabled={i === 0}
                  onClick={() => void moveCategory(c.id, -1)}
                >
                  <IconChevronUp />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`${c.name} nach unten`}
                  disabled={i === categories.length - 1}
                  onClick={() => void moveCategory(c.id, 1)}
                >
                  <IconChevronDown />
                </button>
              </div>
            ),
          )}
          {adding ? (
            <form
              className="card-row pad inline-form"
              onSubmit={(e) => {
                e.preventDefault()
                void addCategory(draft)
                setAdding(false)
              }}
            >
              <input
                className="field"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="z. B. Asia-Laden"
                autoFocus
                aria-label="Neue Kategorie"
              />
              <button type="submit" className="btn primary">
                Anlegen
              </button>
            </form>
          ) : (
            <button
              type="button"
              className="card-row link"
              style={{ color: 'var(--accent-text)', fontWeight: 600 }}
              onClick={() => {
                setAdding(true)
                setEditing(null)
                setDraft('')
              }}
            >
              <IconPlus /> Kategorie hinzufügen
            </button>
          )}
        </div>

        <h2 className="card-title">Gemerkt</h2>
        <div className="card">
          <button type="button" className="card-row link" onClick={() => navigate('/settings/artikel')}>
            <span className="grow">
              {products.length} Artikel gemerkt
              <span className="sub">Für Vorschläge und Kategorien</span>
            </span>
            <IconChevronRight />
          </button>
          <button type="button" className="card-row link" onClick={() => navigate('/settings/vorlagen')}>
            <span className="grow">
              Vorlagen
              <span className="sub">Feste Sets wie „Grundbedarf“ mit einem Tipp einfügen</span>
            </span>
            <IconChevronRight />
          </button>
          <button type="button" className="card-row link" onClick={() => navigate('/verlauf')}>
            <span className="grow">
              Einkaufsverlauf
              <span className="sub">Abgeschlossene Einkäufe ansehen und wiederholen</span>
            </span>
            <IconChevronRight />
          </button>
        </div>

        <h2 className="card-title">Daten</h2>
        <div className="card">
          <button type="button" className="card-row link" onClick={() => void doExport()}>
            <IconDownload />
            <span className="grow">Backup exportieren</span>
          </button>
          <button type="button" className="card-row link" onClick={() => fileInput.current?.click()}>
            <IconUpload />
            <span className="grow">Backup importieren</span>
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void doImport(f)
            }}
          />
        </div>

        <p className="about">Korb {__APP_VERSION__} · Alles bleibt auf diesem Gerät, ohne Konto.</p>
      </main>
    </div>
  )
}
