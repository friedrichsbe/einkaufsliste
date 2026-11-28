import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { feedback, motionReduced } from '../app/feedback'
import { shareText } from '../app/platform'
import { UpdateBanner } from '../app/UpdateBanner'
import { useCategories, useItems, useLists, useProducts, useSettings } from '../data/hooks'
import { clearChecked, deleteItem, restoreItems, setChecked, type AddResult } from '../data/items'
import { updateSettings } from '../data/settings'
import { groupOpen, listToText } from '../domain/share'
import type { Item } from '../domain/types'
import { Buddy, type BuddyMood } from '../ui/Buddy'
import { IconChevronDown, IconSettings, IconShare } from '../ui/icons'
import { useToast } from '../ui/toastContext'
import { AddBar } from './AddBar'
import { Confetti } from './Celebration'
import { DONE_LINES, EMPTY_LINES, pick } from './phrases'
import { ItemRow } from './ItemRow'
import { ItemSheet } from './ItemSheet'
import { ListsSheet } from './ListsSheet'

/** How long a row needs to slide out and fold away before the data really goes. */
const REMOVE_MS = 400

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
  const [flash, setFlash] = useState<Set<string>>(() => new Set())
  const [removing, setRemoving] = useState<Set<string>>(() => new Set())
  const [celebration, setCelebration] = useState(0)
  // Rows only grow in once the list is on screen (not on first paint or when switching lists).
  const [liveFor, setLiveFor] = useState<string | null>(null)
  const [emptyMood] = useState<BuddyMood>(() => (Math.random() < 0.5 ? 'sleepy' : 'waiting'))
  const [emptyLine] = useState(() => pick(EMPTY_LINES))
  const [doneLine] = useState(() => pick(DONE_LINES))

  const listId = list?.id
  const loaded = !!items
  useEffect(() => {
    if (!listId || !loaded) return
    const t = window.setTimeout(() => setLiveFor(listId), 50)
    return () => window.clearTimeout(t)
  }, [listId, loaded])
  const animateIn = liveFor === listId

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
  const openCount = (items?.length ?? 0) - done.length

  // Celebrate when the last open item gets checked.
  const openRef = useRef(openCount)
  useEffect(() => {
    openRef.current = openCount
  }, [openCount])

  useEffect(() => {
    if (!celebration) return
    const t = window.setTimeout(() => setCelebration(0), 2600)
    return () => window.clearTimeout(t)
  }, [celebration])

  useEffect(() => {
    if (!flash.size) return
    const t = window.setTimeout(() => setFlash(new Set()), 1200)
    return () => window.clearTimeout(t)
  }, [flash])

  const onToggle = useCallback((id: string, checked: boolean) => {
    if (checked && openRef.current === 1) {
      feedback('celebrate')
      if (!motionReduced()) setCelebration((c) => c + 1)
    }
    void setChecked(id, checked)
  }, [])
  const onEdit = useCallback((id: string) => setEditId(id), [])

  const onAdded = useCallback(
    (results: AddResult[]) => {
      feedback('add')
      setFlash(new Set(results.map((r) => r.id)))
      const last = results[results.length - 1]
      if (results.length === 1 && last.kind !== 'added') {
        toast.show(
          last.kind === 'merged'
            ? `„${last.name}“ steht schon drauf – Menge angepasst`
            : `„${last.name}“ ist zurück auf der Liste`,
        )
      }
    },
    [toast],
  )

  /** Slide rows out, then run the data change. */
  const animateOut = useCallback((ids: string[], then: () => Promise<void>) => {
    const wait = motionReduced() ? 0 : REMOVE_MS
    setRemoving((s) => new Set([...s, ...ids]))
    window.setTimeout(() => {
      void then().finally(() =>
        setRemoving((s) => {
          const next = new Set(s)
          ids.forEach((id) => next.delete(id))
          return next
        }),
      )
    }, wait)
  }, [])

  const onDelete = useCallback(
    (item: Item) => {
      feedback('delete')
      animateOut([item.id], async () => {
        const removed = await toast.guard(() => deleteItem(item.id))
        if (removed) toast.undo(`„${removed.name}“ gelöscht`, () => void restoreItems([removed]))
      })
    },
    [animateOut, toast],
  )

  if (!list || !items || !categories || !products || !settings) return null

  const total = items.length
  const collapsed = settings.checkedCollapsed

  const finish = () => {
    feedback('finish')
    animateOut(
      done.map((i) => i.id),
      async () => {
        const removed = await toast.guard(() => clearChecked(list.id))
        if (removed?.length) toast.undo(`${removed.length} Artikel entfernt`, () => void restoreItems(removed))
      },
    )
  }

  const share = async () => {
    const outcome = await toast.guard(() => shareText(list.name, listToText(list.name, items, categories)))
    if (outcome === 'copied') toast.show('Liste in die Zwischenablage kopiert')
  }

  const row = (i: Item, color?: string) => (
    <ItemRow
      key={i.id}
      item={i}
      color={color}
      flash={flash.has(i.id)}
      animateIn={animateIn}
      removing={removing.has(i.id)}
      onToggle={onToggle}
      onEdit={onEdit}
    />
  )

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
          <div className="hero">
            <Buddy mood={emptyMood} />
            <h2>{emptyLine[0]}</h2>
            <p>{emptyLine[1]}</p>
          </div>
        )}

        {groups.map(({ category, items: groupItems }) => (
          <section
            key={category.id}
            className="group"
            aria-label={category.name}
            style={{ ['--c' as string]: category.color }}
          >
            <div className="group-head">
              <span className="dot" />
              {category.name}
              <span className="count">{groupItems.length}</span>
            </div>
            {groupItems.map((i) => row(i, category.color))}
          </section>
        ))}

        {total > 0 && groups.length === 0 && (
          <div className="hero all-done">
            <Buddy mood="happy" cheer={celebration > 0} />
            <h2>{doneLine[0]}</h2>
            <p>{doneLine[1]}</p>
            <button type="button" className="btn primary" onClick={finish}>
              Einkauf abschließen
            </button>
          </div>
        )}

        {done.length > 0 && (
          <section className="group done" aria-label="Im Korb">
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
                <button type="button" className="btn ghost small" onClick={finish}>
                  Abschließen
                </button>
              )}
            </div>
            {!collapsed && done.map((i) => row(i, catById.get(i.categoryId)?.color))}
          </section>
        )}
      </main>

      <AddBar listId={list.id} products={products} categories={categories} openKeys={openKeys} onAdded={onAdded} />

      <ItemSheet
        item={items.find((i) => i.id === editId)}
        categories={categories}
        onClose={() => setEditId(null)}
        onDelete={onDelete}
      />
      <ListsSheet open={listsOpen} activeId={list.id} onClose={() => setListsOpen(false)} />
      {celebration > 0 && <Confetti key={celebration} />}
    </div>
  )
}
