import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { feedback } from '../app/feedback'
import type { Category, Item } from '../domain/types'
import type { DragHandlers } from './ItemRow'

/** React state changes only on start/end and when the aisle under the finger changes; position lives in a ref. */
interface DragState {
  item: Item
  over: string | null
}

const EDGE = 110
const SPEED = 9

/** Which aisle is under the finger: a list card or a chip in the tray (both carry data-cat). */
function categoryAt(x: number, y: number): string | null {
  const el = document.elementFromPoint(x, y)
  return el?.closest<HTMLElement>('[data-cat]')?.dataset.cat ?? null
}

/**
 * Long-press drag of an item into another aisle (ROADMAP Etappe 2 #19). Returns row handlers, the current state and
 * the overlay (floating ghost + tray with every category, so empty aisles are reachable too).
 */
export function useItemDrag(categories: Category[], onDrop: (item: Item, categoryId: string) => void) {
  const [drag, setDrag] = useState<DragState | null>(null)
  const state = useRef<DragState | null>(null)
  const pos = useRef({ x: 0, y: 0 })
  const ghost = useRef<HTMLDivElement>(null)
  const frame = useRef(0)

  const update = (next: DragState | null) => {
    state.current = next
    setDrag(next)
  }

  // While dragging: no page scroll from touch, and gentle auto-scroll near the top/bottom edge.
  const active = !!drag
  useEffect(() => {
    if (!active) return
    const block = (e: TouchEvent) => e.preventDefault()
    document.addEventListener('touchmove', block, { passive: false })
    const tick = () => {
      if (state.current) {
        const { y } = pos.current
        const trayTop = document.querySelector('.drag-tray')?.getBoundingClientRect().top ?? innerHeight
        if (y < EDGE) window.scrollBy(0, -SPEED)
        else if (y < trayTop && y > trayTop - EDGE / 2) window.scrollBy(0, SPEED)
      }
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
    return () => {
      document.removeEventListener('touchmove', block)
      cancelAnimationFrame(frame.current)
    }
  }, [active])

  const handlers: DragHandlers = useMemo(
    () => ({
      onDragStart: (item, x, y) => {
        pos.current = { x, y }
        update({ item, over: null })
      },
      onDragMove: (x, y) => {
        const s = state.current
        if (!s) return
        pos.current = { x, y }
        if (ghost.current) ghost.current.style.transform = `translate(${x - 40}px, ${y - 28}px)`
        const over = categoryAt(x, y)
        if (over === s.over) return
        if (over && over !== s.item.categoryId) feedback('threshold')
        update({ ...s, over })
      },
      onDragEnd: (drop) => {
        const s = state.current
        update(null)
        if (drop && s?.over && s.over !== s.item.categoryId) onDrop(s.item, s.over)
      },
    }),
    [onDrop],
  )

  // The ghost is positioned from outside React (no re-render per finger move): place it once when it mounts.
  const placeGhost = useCallback((el: HTMLDivElement | null) => {
    ghost.current = el
    if (!el) return
    const t = `translate(${pos.current.x - 40}px, ${pos.current.y - 28}px)`
    el.style.transform = t
    el.style.setProperty('--gx', `${pos.current.x - 40}px`)
    el.style.setProperty('--gy', `${pos.current.y - 28}px`)
  }, [])

  const target = drag && drag.over !== drag.item.categoryId ? drag.over : null

  const overlay = drag ? (
    <>
      <div ref={placeGhost} className="drag-ghost">
        <span
          className="dot"
          style={{ ['--c' as string]: categories.find((c) => c.id === (target ?? drag.item.categoryId))?.color }}
        />
        {drag.item.name}
      </div>
      <div className="drag-tray" aria-hidden="true">
        <div className="suggest-title">In Kategorie ziehen</div>
        <div className="chips">
          {categories.map((c) => (
            <span
              key={c.id}
              data-cat={c.id}
              className={`chip${c.id === target ? ' active' : ''}`}
              style={{ ['--c' as string]: c.color, opacity: c.id === drag.item.categoryId ? 0.45 : 1 }}
            >
              <span className="dot" style={{ ['--c' as string]: c.color }} />
              {c.name}
            </span>
          ))}
        </div>
      </div>
    </>
  ) : null

  const isLifted = useCallback((id: string) => drag?.item.id === id, [drag])

  return { handlers, overlay, target, dragging: active, isLifted }
}
