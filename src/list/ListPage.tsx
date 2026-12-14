import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { feedback, motionReduced } from '../app/feedback'
import { UpdateBanner } from '../app/UpdateBanner'
import { useCategories, useItems, useLists, useProducts, useSettings } from '../data/hooks'
import { deleteItem, restoreItems, setChecked, updateItem, type AddResult } from '../data/items'
import { finishShopping, undoFinish } from '../data/snapshots'
import { markUsed, updateSettings } from '../data/settings'
import { groupOpen } from '../domain/share'
import type { Item } from '../domain/types'
import type { BuddyMood } from '../ui/Buddy'
import { LiveBuddy } from '../ui/LiveBuddy'
import { IconChevronDown, IconSettings, IconShare } from '../ui/icons'
import { useToast } from '../ui/toastContext'
import { AddBar } from './AddBar'
import { Confetti } from './Celebration'
import { FinishScene } from './FinishScene'
import { DONE_LINES, EMPTY_LINES, pick } from './phrases'
import { ItemRow } from './ItemRow'
import { ItemSheet } from './ItemSheet'
import { ListsSheet } from './ListsSheet'
import { ShareSheet } from './ShareSheet'
import { TipLine } from './TipLine'
import { useItemDrag } from './useItemDrag'

/** How long a row needs to slide out and fold away before the data really goes. */
const REMOVE_MS = 400
/** Horizontal distance that switches to the neighbouring list. */
const LIST_SWIPE = 70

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
  const [shareOpen, setShareOpen] = useState(false)
  const [flash, setFlash] = useState<Set<string>>(() => new Set())
  const [removing, setRemoving] = useState<Set<string>>(() => new Set())
  const [celebration, setCelebration] = useState(0)
  /** Number of articles while the "Einkauf abschließen" reward plays. */
  const [finishing, setFinishing] = useState<number | null>(null)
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

  // Long-press drag into another aisle; the choice is learned for next time (rememberProduct).
  const allCategories = useMemo(() => categories ?? [], [categories])
  const onDrop = useCallback(
    (item: Item, categoryId: string) => {
      const target = allCategories.find((c) => c.id === categoryId)
      feedback('add')
      void markUsed('drag')
      void toast
        .guard(() => updateItem(item.id, { categoryId }))
        .then(() => {
          setFlash(new Set([item.id]))
          toast.show(`„${item.name}“ → ${target?.name ?? 'Kategorie'} · wird gemerkt`)
        })
    },
    [allCategories, toast],
  )
  const drag = useItemDrag(allCategories, onDrop)

  // Swipe sideways on the page (not on a row) to switch lists.
  const [slide, setSlide] = useState<{ dir: 1 | -1; n: number } | null>(null)
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const switchList = (dir: 1 | -1) => {
    if (!lists || !list) return
    const i = lists.findIndex((l) => l.id === list.id)
    const next = lists[i + dir]
    if (!next) {
      feedback('uncheck')
      return
    }
    feedback('threshold')
    void markUsed('list-swipe')
    setSlide((s) => ({ dir, n: (s?.n ?? 0) + 1 }))
    void updateSettings({ lastListId: next.id })
  }

  if (!list || !lists || !items || !categories || !products || !settings) return null

  const total = items.length
  const collapsed = settings.checkedCollapsed

  const finish = () => {
    feedback('finish')
    void markUsed('finish')
    const run = async () => {
      const r = await toast.guard(() => finishShopping(list))
      if (r?.removed.length)
        toast.undo(
          `Einkauf abgeschlossen · ${r.removed.length} Artikel im Verlauf`,
          () => void undoFinish(r.removed, r.tripId),
        )
    }
    if (motionReduced()) {
      void run()
      return
    }
    setCelebration(0)
    setFinishing(done.length)
    // The scene covers the screen; change the data once it has faded in.
    window.setTimeout(() => void run(), 250)
  }

  const row = (i: Item, color?: string) => (
    <ItemRow
      key={i.id}
      item={i}
      color={color}
      flash={flash.has(i.id)}
      animateIn={animateIn}
      removing={removing.has(i.id)}
      lifted={drag.isLifted(i.id)}
      onToggle={onToggle}
      onEdit={onEdit}
      onDelete={onDelete}
      {...drag.handlers}
    />
  )

  return (
    <div
      className="page"
      onPointerDown={(e) => {
        const t = e.target as Element
        swipe.current = t.closest('.item, .addbar-wrap, .drag-tray, .buddy-live, input, dialog')
          ? null
          : { x: e.clientX, y: e.clientY }
      }}
      onPointerUp={(e) => {
        const s = swipe.current
        swipe.current = null
        if (!s || lists.length < 2) return
        const dx = e.clientX - s.x
        const dy = e.clientY - s.y
        if (Math.abs(dx) > LIST_SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5) switchList(dx < 0 ? 1 : -1)
      }}
      onPointerCancel={() => (swipe.current = null)}
    >
      <header className={`topbar${scrolled ? ' scrolled' : ''}`}>
        <button type="button" className="list-title" onClick={() => setListsOpen(true)} aria-haspopup="dialog">
          <span>{list.name}</span>
          <IconChevronDown />
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Liste teilen"
          onClick={() => setShareOpen(true)}
          disabled={!groups.length}
        >
          <IconShare />
        </button>
        <button type="button" className="icon-btn" aria-label="Einstellungen" onClick={() => navigate('/settings')}>
          <IconSettings />
        </button>
      </header>

      {lists.length > 1 && (
        <div className="list-dots" aria-hidden="true">
          {lists.map((l) => (
            <i key={l.id} className={l.id === list.id ? 'on' : undefined} />
          ))}
        </div>
      )}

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

      <main
        key={list.id}
        className={`list-body${slide && !motionReduced() ? (slide.dir > 0 ? ' slide-next' : ' slide-prev') : ''}`}
      >
        {total === 0 && (
          <div className="hero">
            <LiveBuddy mood={emptyMood} />
            <h2>{emptyLine[0]}</h2>
            {settings.tips ? <TipLine used={settings.usedFeatures} /> : <p>{emptyLine[1]}</p>}
          </div>
        )}

        {groups.map(({ category, items: groupItems }) => (
          <div key={category.id} className="group-wrap">
            <section
              className={`group${drag.target === category.id ? ' drop-target' : ''}`}
              aria-label={category.name}
              data-cat={category.id}
              style={{ ['--c' as string]: category.color }}
            >
              <div className="group-head">
                <span className="dot" />
                {category.name}
                <span className="count">{groupItems.length}</span>
              </div>
              {groupItems.map((i) => row(i, category.color))}
            </section>
          </div>
        ))}

        {total > 0 && groups.length === 0 && (
          <div className="hero all-done">
            <LiveBuddy mood="happy" cheer={celebration > 0} />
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

        {groups.length > 0 && (
          <div className="basket-end">
            <LiveBuddy mood="waiting" fill={done.length / total} catchKey={done.length} />
            {settings.tips && <TipLine used={settings.usedFeatures} />}
          </div>
        )}
      </main>

      {!drag.dragging && (
        <AddBar listId={list.id} products={products} categories={categories} openKeys={openKeys} onAdded={onAdded} />
      )}
      {drag.overlay}

      <ItemSheet
        item={items.find((i) => i.id === editId)}
        categories={categories}
        onClose={() => setEditId(null)}
        onDelete={onDelete}
      />
      <ShareSheet
        open={shareOpen}
        list={list}
        items={items}
        categories={categories}
        onClose={() => setShareOpen(false)}
      />
      <ListsSheet open={listsOpen} activeId={list.id} onClose={() => setListsOpen(false)} />
      {celebration > 0 && <Confetti key={celebration} />}
      {finishing !== null && <FinishScene count={finishing} onDone={() => setFinishing(null)} />}
    </div>
  )
}
