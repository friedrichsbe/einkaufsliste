import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { shareText } from '../app/platform'
import { UpdateBanner } from '../app/UpdateBanner'
import { useCategories, useItems, useLists, useProducts, useSettings } from '../data/hooks'
import { clearChecked, restoreItems, setChecked, type AddResult } from '../data/items'
import { updateSettings } from '../data/settings'
import { groupOpen, listToText } from '../domain/share'
import { IconBasket, IconChevronDown, IconSettings, IconShare } from '../ui/icons'
import { useToast } from '../ui/toastContext'
import { AddBar } from './AddBar'
import { ItemRow } from './ItemRow'
import { ItemSheet } from './ItemSheet'
import { ListsSheet } from './ListsSheet'

function useScrolled() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return scrolled
}

/** The main screen: the current list, grouped by aisle (docs/DESIGN.md §5.1). */
export function ListPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const settings = useSettings()
  const lists = useLists()
  const list = lists?.find((l) => l.id === settings?.lastListId) ?? lists?.[0]
  const items = useItems(list?.id)
  const categories = useCategories()
  const products = useProducts()
  const scrolled = useScrolled()

  const [editId, setEditId] = useState<string | null>(null)
  const [listsOpen, setListsOpen] = useState(false)
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null)

  const catById = useMemo(() => new Map((categories ?? []).map((c) => [c.id, c])), [categories])
  const groups = useMemo(() => groupOpen(items ?? [], categories ?? []), [items, categories])
  const done = useMemo(
    () => (items ?? []).filter((i) => i.checkedAt !== null).sort((a, b) => b.checkedAt! - a.checkedAt!),
    [items],
  )
  const openKeys = useMemo(
    () => new Set((items ?? []).filter((i) => i.checkedAt === null).map((i) => i.nameKey)),
    [items],
  )

  const onToggle = useCallback((id: string, checked: boolean) => void setChecked(id, checked), [])
  const onEdit = useCallback((id: string) => setEditId(id), [])

  const onAdded = useCallback(
    (results: AddResult[]) => {
      const last = results[results.length - 1]
      if (results.length === 1 && last.kind !== 'added') {
        setFlash((f) => ({ id: last.id, n: (f?.n ?? 0) + 1 }))
        toast.show(
          last.kind === 'merged'
            ? `„${last.name}“ steht schon drauf – Menge angepasst`
            : `„${last.name}“ ist zurück auf der Liste`,
        )
      }
    },
    [toast],
  )

  useEffect(() => {
    if (!flash) return
    const t = window.setTimeout(() => setFlash(null), 1000)
    return () => window.clearTimeout(t)
  }, [flash])

  if (!list || !items || !categories || !products || !settings) return null

  const total = items.length
  const collapsed = settings.checkedCollapsed

  const finish = async () => {
    const removed = await toast.guard(() => clearChecked(list.id))
    if (removed?.length) toast.undo(`${removed.length} Artikel entfernt`, () => void restoreItems(removed))
  }

  const share = async () => {
    const outcome = await toast.guard(() => shareText(list.name, listToText(list.name, items, categories)))
    if (outcome === 'copied') toast.show('Liste in die Zwischenablage kopiert')
  }

  return (
    <div className="page">
      <header className={`topbar${scrolled ? ' scrolled' : ''}`}>
        <button type="button" className="list-title" onClick={() => setListsOpen(true)} aria-haspopup="dialog">
          <span>{list.name}</span>
          <IconChevronDown />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Liste teilen"
          onClick={() => void share()}
          disabled={!groups.length}
        >
          <IconShare />
        </button>
        <button type="button" className="icon-btn" aria-label="Einstellungen" onClick={() => navigate('/settings')}>
          <IconSettings />
        </button>
      </header>

      {total > 0 && (
        <div className="progress" aria-label={`${done.length} von ${total} erledigt`}>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${(done.length / total) * 100}%` }} />
          </div>
          <span className="num">
            {done.length} von {total}
          </span>
        </div>
      )}

      <UpdateBanner />

      <main className="list-body">
        {total === 0 && (
          <div className="empty">
            <div className="empty-mark">
              <IconBasket />
            </div>
            <h2>Die Liste ist leer</h2>
            <p>Tippe unten, was du brauchst. Du kannst auch mehrere Zeilen auf einmal einfügen.</p>
          </div>
        )}

        {groups.map(({ category, items: groupItems }) => (
          <section key={category.id} className="group" aria-label={category.name}>
            <div className="group-head">
              <span className="dot" style={{ ['--c' as string]: category.color }} />
              {category.name}
              <span className="count">{groupItems.length}</span>
            </div>
            {groupItems.map((i) => (
              <ItemRow
                key={i.id}
                item={i}
                color={category.color}
                flash={flash?.id === i.id}
                onToggle={onToggle}
                onEdit={onEdit}
              />
            ))}
          </section>
        ))}

        {total > 0 && groups.length === 0 && (
          <div className="all-done">
            <h2>Alles im Korb!</h2>
            <p>Fertig mit dem Einkauf? Abgehakte Artikel werden entfernt und für Vorschläge gemerkt.</p>
            <button type="button" className="btn primary" onClick={() => void finish()}>
              Einkauf abschließen
            </button>
          </div>
        )}

        {done.length > 0 && (
          <section aria-label="Im Korb">
            <div className="done-head">
              <button
                type="button"
                className="done-toggle"
                aria-expanded={!collapsed}
                onClick={() => void updateSettings({ checkedCollapsed: !collapsed })}
              >
                <IconChevronDown />
                Im Korb · {done.length}
              </button>
              {groups.length > 0 && (
                <button type="button" className="btn ghost small" onClick={() => void finish()}>
                  Abschließen
                </button>
              )}
            </div>
            {!collapsed &&
              done.map((i) => (
                <ItemRow
                  key={i.id}
                  item={i}
                  color={catById.get(i.categoryId)?.color}
                  flash={flash?.id === i.id}
                  onToggle={onToggle}
                  onEdit={onEdit}
                />
              ))}
          </section>
        )}
      </main>

      <AddBar listId={list.id} products={products} categories={categories} openKeys={openKeys} onAdded={onAdded} />

      <ItemSheet item={items.find((i) => i.id === editId)} categories={categories} onClose={() => setEditId(null)} />
      <ListsSheet open={listsOpen} activeId={list.id} onClose={() => setListsOpen(false)} />
    </div>
  )
}
