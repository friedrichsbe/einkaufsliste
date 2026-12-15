import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { deleteBarcode, renameBarcode, rememberBarcode } from '../data/barcodes'
import { useBarcodes } from '../data/hooks'
import { IconBack, IconPencil, IconX } from '../ui/icons'
import { useToast } from '../ui/toastContext'

/** Scanned barcodes and the names Korb remembers for them (Etappe 6): fix a wrong name, or forget a code. */
export function BarcodesPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const barcodes = useBarcodes()
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')

  if (!barcodes) return null

  const save = (code: string) => {
    setEditing(null)
    void toast.guard(() => renameBarcode(code, draft))
  }

  const forget = async (code: string) => {
    const gone = await toast.guard(() => deleteBarcode(code))
    if (gone) toast.undo(`„${gone.name}“ vergessen`, () => void rememberBarcode(gone.code, gone.name))
  }

  return (
    <div className="page">
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="Zurück" onClick={() => navigate('/settings')}>
          <IconBack />
        </button>
        <h1 className="page-title">Gemerkte Barcodes</h1>
      </header>
      <main className="settings">
        {barcodes.length > 0 ? (
          <div className="card">
            {barcodes.map((b) =>
              editing === b.code ? (
                <form
                  key={b.code}
                  className="card-row pad inline-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    save(b.code)
                  }}
                >
                  <input
                    className="field"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    aria-label={`Name für ${b.code}`}
                    autoFocus
                  />
                  <button type="submit" className="btn primary small" disabled={!draft.trim()}>
                    Speichern
                  </button>
                </form>
              ) : (
                <div key={b.code} className="card-row">
                  <span className="grow">
                    {b.name}
                    <span className="sub">{b.code}</span>
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`${b.name} umbenennen`}
                    onClick={() => {
                      setEditing(b.code)
                      setDraft(b.name)
                    }}
                  >
                    <IconPencil />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`${b.name} vergessen`}
                    onClick={() => void forget(b.code)}
                  >
                    <IconX />
                  </button>
                </div>
              ),
            )}
          </div>
        ) : (
          <p className="about">Noch keine Barcodes gemerkt. Jeder Artikel, den du scannst, landet hier.</p>
        )}
      </main>
    </div>
  )
}
