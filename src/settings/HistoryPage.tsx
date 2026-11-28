import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { feedback } from '../app/feedback'
import { useCategories, useSettings, useTrips } from '../data/hooks'
import { deleteTrip, removeAdded, repeatTrip, restoreTrip } from '../data/snapshots'
import { markUsed } from '../data/settings'
import { formatQty } from '../domain/parse'
import type { Trip } from '../domain/types'
import { IconBack, IconChevronDown, IconTrash, IconUndo } from '../ui/icons'
import { useToast } from '../ui/toastContext'

const dayFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
const timeFmt = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' })

function dayLabel(ts: number, now = new Date()): string {
  const d = new Date(ts)
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diff = Math.round((startOf(now) - startOf(d)) / 86_400_000)
  if (diff === 0) return 'Heute'
  if (diff === 1) return 'Gestern'
  return dayFmt.format(d)
}

/**
 * Einkaufsverlauf (ROADMAP Etappe 4 #22): every "Einkauf abschließen" is kept (last 100). Tap a trip to see what was
 * bought; "Wiederholen" puts it on the current list again.
 */
export function HistoryPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const trips = useTrips()
  const categories = useCategories() ?? []
  const settings = useSettings()
  const [open, setOpen] = useState<string | null>(null)

  const days = useMemo(() => {
    const out: Array<{ label: string; trips: Trip[] }> = []
    for (const t of trips ?? []) {
      const label = dayLabel(t.finishedAt)
      const last = out[out.length - 1]
      if (last?.label === label) last.trips.push(t)
      else out.push({ label, trips: [t] })
    }
    return out
  }, [trips])

  if (!trips) return null
  const color = (id?: string) => categories.find((c) => c.id === id)?.color

  const repeat = async (t: Trip) => {
    const listId = settings?.lastListId
    if (!listId) return
    void markUsed('history')
    const r = await toast.guard(() => repeatTrip(listId, t.id))
    if (!r) return
    feedback('add')
    navigate('/')
    toast.undo(`${r.length} Artikel wieder auf der Liste`, () => void removeAdded(r))
  }

  const remove = async (id: string) => {
    const t = await deleteTrip(id)
    if (t) toast.undo('Einkauf aus dem Verlauf entfernt', () => void restoreTrip(t))
  }

  return (
    <div className="page">
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="Zurück" onClick={() => navigate(-1)}>
          <IconBack />
        </button>
        <h1 className="page-title">Einkaufsverlauf</h1>
      </header>
      <main className="settings">
        {trips.length === 0 ? (
          <p className="empty-note">
            Noch keine Einkäufe. Wenn du einen Einkauf abschließt, landet er hier, und du kannst ihn später mit einem
            Tipp wiederholen.
          </p>
        ) : (
          days.map((day) => (
            <div key={day.label}>
              <h2 className="trip-day">{day.label}</h2>
              {day.trips.map((t) => {
                const expanded = open === t.id
                return (
                  <section key={t.id} className="card trip">
                    <button
                      type="button"
                      className="trip-head"
                      aria-expanded={expanded}
                      onClick={() => setOpen(expanded ? null : t.id)}
                    >
                      <span className="grow">
                        <strong>{t.listName}</strong>
                        <span className="sub">
                          {timeFmt.format(t.finishedAt)} Uhr · {t.items.length} Artikel
                        </span>
                      </span>
                      <IconChevronDown />
                    </button>
                    {expanded && (
                      <>
                        <div className="trip-items">
                          {t.items.map((e, i) => (
                            <span key={i} className="chip">
                              <span className="dot" style={{ ['--c' as string]: color(e.categoryId) }} />
                              {formatQty(e.qty, e.unit) ? `${formatQty(e.qty, e.unit)} ` : ''}
                              {e.name}
                            </span>
                          ))}
                        </div>
                        <div className="trip-actions">
                          <button type="button" className="btn danger small" onClick={() => void remove(t.id)}>
                            <IconTrash /> Entfernen
                          </button>
                          <button type="button" className="btn primary small" onClick={() => void repeat(t)}>
                            <IconUndo /> Wiederholen
                          </button>
                        </div>
                      </>
                    )}
                  </section>
                )
              })}
            </div>
          ))
        )}
      </main>
    </div>
  )
}
