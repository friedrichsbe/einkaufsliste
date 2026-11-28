import { memo, useEffect, useRef, useState } from 'react'
import { feedback, motionReduced } from '../app/feedback'
import { markUsed } from '../data/settings'
import type { Item } from '../domain/types'
import { IconCheckThin, IconPencil, IconTrash, IconUndo } from '../ui/icons'
import { QtyPill } from './QtyPill'

/** Check-away choreography: tick + burst → short pause to see it → row folds away → write. */
const SHOW_CHECKED = 420
const COLLAPSE = 260
const LONG_PRESS = 450
const BURST = [0, 45, 90, 135, 180, 225, 270, 315]
/** Swipe: start once the finger clearly moves sideways; act past ~35 % of the row (max 120 px). */
const SWIPE_START = 10
const SWIPE_ARM = (w: number) => Math.min(120, w * 0.35)

export interface DragHandlers {
  onDragStart: (item: Item, x: number, y: number) => void
  onDragMove: (x: number, y: number) => void
  onDragEnd: (drop: boolean) => void
}

interface Props extends DragHandlers {
  item: Item
  color?: string
  flash?: boolean
  /** Rows that mount after the list is on screen grow in (new item, undo, moved between sections). */
  animateIn?: boolean
  /** Set by the list while a delete animation runs. */
  removing?: boolean
  /** This row is being dragged (shown faded in place). */
  lifted?: boolean
  onToggle: (id: string, checked: boolean) => void
  onEdit: (id: string) => void
  onDelete: (item: Item) => void
}

type Phase = 'idle' | 'checked' | 'collapsing'

interface Gesture {
  pointer: number
  x0: number
  y0: number
  mode: 'pending' | 'swipe' | 'scroll' | 'drag'
  armed: -1 | 0 | 1
  moved: boolean
  timer: number
}

/**
 * One shopping-list row (docs/DESIGN.md §5.1, §10, ROADMAP Etappe 2):
 *   tap → check · swipe right → check / back · swipe left → delete · long press → drag to another aisle
 *   (released without moving → edit) · pencil → edit · quantity pill → inline stepper
 */
export const ItemRow = memo(function ItemRow(props: Props) {
  const { item, color, flash, animateIn, removing, lifted, onToggle, onEdit } = props
  const checked = item.checkedAt !== null
  const [phase, setPhase] = useState<Phase>('idle')
  const [enter] = useState(() => !!animateIn && !motionReduced())
  const [burstKey, setBurstKey] = useState(0)
  const [dx, setDx] = useState(0)
  const [settling, setSettling] = useState(false)
  const [armed, setArmed] = useState<-1 | 0 | 1>(0)
  const timers = useRef<number[]>([])
  const g = useRef<Gesture | null>(null)
  const suppressClick = useRef(false)
  const ref = useRef<HTMLDivElement>(null)

  // Latest props for handlers that outlive a render (timers, pointer capture).
  const latest = useRef(props)
  useEffect(() => {
    latest.current = props
  })

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }

  // Leaving the screen mid-animation still commits the check.
  useEffect(
    () => () => {
      if (timers.current.length) {
        timers.current.forEach((t) => window.clearTimeout(t))
        latest.current.onToggle(latest.current.item.id, true)
      }
      if (g.current) window.clearTimeout(g.current.timer)
    },
    [],
  )

  useEffect(() => {
    if (flash) ref.current?.scrollIntoView({ block: 'nearest', behavior: motionReduced() ? 'auto' : 'smooth' })
  }, [flash])

  const toggle = () => {
    if (checked) {
      feedback('uncheck')
      onToggle(item.id, false)
      return
    }
    if (phase !== 'idle') {
      clearTimers()
      setPhase('idle')
      feedback('uncheck')
      return
    }
    setPhase('checked')
    setBurstKey((k) => k + 1)
    feedback('check')
    const reduced = motionReduced()
    const show = reduced ? 250 : SHOW_CHECKED
    timers.current = [
      window.setTimeout(() => setPhase('collapsing'), show),
      window.setTimeout(
        () => {
          timers.current = []
          latest.current.onToggle(latest.current.item.id, true)
        },
        show + (reduced ? 0 : COLLAPSE),
      ),
    ]
  }

  const settle = (to = 0) => {
    setSettling(true)
    setDx(to)
    setArmed(0)
    window.setTimeout(() => setSettling(false), 280)
  }

  const endGesture = (cancelled: boolean) => {
    const s = g.current
    if (!s) return
    g.current = null
    window.clearTimeout(s.timer)
    if (s.mode === 'swipe') {
      suppressClick.current = true
      const width = ref.current?.offsetWidth ?? 360
      if (!cancelled && s.armed === 1) {
        void markUsed('swipe-check')
        settle(0)
        toggle()
      } else if (!cancelled && s.armed === -1) {
        void markUsed('swipe-delete')
        // Fly out to the left, then let the list fold the row away.
        setSettling(true)
        setDx(-width)
        window.setTimeout(() => latest.current.onDelete(latest.current.item), motionReduced() ? 0 : 140)
      } else settle(0)
    } else if (s.mode === 'drag') {
      suppressClick.current = true
      document.documentElement.classList.remove('dragging')
      if (!cancelled && !s.moved) {
        latest.current.onDragEnd(false)
        latest.current.onEdit(latest.current.item.id)
      } else latest.current.onDragEnd(!cancelled)
    }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || removing) return
    if ((e.target as Element).closest('.qty-inline')) return
    const el = e.currentTarget
    const pointer = e.pointerId
    const s: Gesture = { pointer, x0: e.clientX, y0: e.clientY, mode: 'pending', armed: 0, moved: false, timer: 0 }
    s.timer = window.setTimeout(() => {
      if (g.current !== s || s.mode !== 'pending') return
      s.mode = 'drag'
      feedback('threshold')
      try {
        el.setPointerCapture(pointer)
      } catch {
        // pointer already gone
      }
      document.documentElement.classList.add('dragging')
      latest.current.onDragStart(latest.current.item, s.x0, s.y0)
    }, LONG_PRESS)
    g.current = s
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = g.current
    if (!s || e.pointerId !== s.pointer) return
    const mx = e.clientX - s.x0
    const my = e.clientY - s.y0
    if (s.mode === 'pending') {
      if (Math.abs(mx) > SWIPE_START && Math.abs(mx) > Math.abs(my) * 1.4) {
        s.mode = 'swipe'
        window.clearTimeout(s.timer)
        e.currentTarget.setPointerCapture(e.pointerId)
      } else if (Math.abs(my) > SWIPE_START) {
        s.mode = 'scroll'
        window.clearTimeout(s.timer)
      }
    }
    if (s.mode === 'swipe') {
      const width = e.currentTarget.offsetWidth
      const arm = SWIPE_ARM(width)
      // Rubber band past the threshold.
      const over = Math.abs(mx) - arm
      const shown = over > 0 ? Math.sign(mx) * (arm + over * 0.45) : mx
      setDx(shown)
      const next: -1 | 0 | 1 = Math.abs(mx) >= arm ? (mx > 0 ? 1 : -1) : 0
      if (next !== s.armed) {
        s.armed = next
        setArmed(next)
        if (next !== 0) feedback('threshold')
      }
    } else if (s.mode === 'drag') {
      if (Math.hypot(mx, my) > 8) s.moved = true
      latest.current.onDragMove(e.clientX, e.clientY)
    }
  }

  const shown = checked || phase !== 'idle'
  const rowClass = `row${enter ? ' entering' : ''}${phase === 'collapsing' ? ' collapsing' : ''}${removing ? ' removing' : ''}`
  const swiping = dx !== 0 || settling

  return (
    <div className={rowClass}>
      <div className="row-inner">
        {dx > 0 && (
          <div className={`swipe-bg right${armed === 1 ? ' armed' : ''}`} aria-hidden="true">
            {checked ? <IconUndo /> : <IconCheckThin />}
            {checked ? 'Zurück' : 'Erledigt'}
          </div>
        )}
        {dx < 0 && (
          <div className={`swipe-bg left${armed === -1 ? ' armed' : ''}`} aria-hidden="true">
            Löschen
            <IconTrash />
          </div>
        )}
        <div
          ref={ref}
          className={`item${shown ? ' is-checked' : ''}${flash ? ' flash' : ''}${swiping ? ' swiping' : ''}${settling ? ' settling' : ''}${lifted ? ' lifted' : ''}`}
          style={{ ['--c' as string]: color, transform: dx ? `translateX(${dx}px)` : undefined }}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => endGesture(false)}
          onPointerCancel={() => endGesture(true)}
          onClickCapture={(e) => {
            if (suppressClick.current) {
              suppressClick.current = false
              e.stopPropagation()
              e.preventDefault()
            }
          }}
        >
          <button type="button" className="item-main" role="checkbox" aria-checked={shown} onClick={toggle}>
            <span className="check">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" aria-hidden="true">
                <path d="m5 12.5 4.5 4.5L19 7.5" pathLength="1" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {burstKey > 0 && phase !== 'idle' && !motionReduced() && (
                <span className="burst" key={burstKey} aria-hidden="true">
                  {BURST.map((a) => (
                    <i key={a} style={{ ['--a' as string]: `${a + 22}deg` }} />
                  ))}
                </span>
              )}
            </span>
            <span className="item-text">
              <span className="item-name">{item.name}</span>
              {item.note && <span className="item-note">{item.note}</span>}
            </span>
          </button>
          <QtyPill item={item} />
          <button
            type="button"
            className="icon-btn edit"
            aria-label={`${item.name} bearbeiten`}
            onClick={() => onEdit(item.id)}
          >
            <IconPencil />
          </button>
        </div>
      </div>
    </div>
  )
})
