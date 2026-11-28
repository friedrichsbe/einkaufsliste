import { memo, useEffect, useRef, useState } from 'react'
import { feedback, motionReduced } from '../app/feedback'
import { formatQty } from '../domain/parse'
import type { Item } from '../domain/types'
import { IconPencil } from '../ui/icons'

/** Check-away choreography: tick + burst → short pause to see it → row folds away → write. */
const SHOW_CHECKED = 420
const COLLAPSE = 260
const LONG_PRESS = 500
const BURST = [0, 45, 90, 135, 180, 225, 270, 315]

interface Props {
  item: Item
  color?: string
  flash?: boolean
  /** Rows that mount after the list is on screen grow in (new item, undo, moved between sections). */
  animateIn?: boolean
  /** Set by the list while a delete animation runs. */
  removing?: boolean
  onToggle: (id: string, checked: boolean) => void
  onEdit: (id: string) => void
}

type Phase = 'idle' | 'checked' | 'collapsing'

/**
 * Tap = check, long press or the pencil = edit. The check is visual first and written after the row has folded away,
 * so nothing jumps under the finger; a second tap before that cancels.
 */
export const ItemRow = memo(function ItemRow({ item, color, flash, animateIn, removing, onToggle, onEdit }: Props) {
  const checked = item.checkedAt !== null
  const [phase, setPhase] = useState<Phase>('idle')
  const [enter] = useState(() => !!animateIn && !motionReduced())
  const [burstKey, setBurstKey] = useState(0)
  const timers = useRef<number[]>([])
  const press = useRef<{ t: number; x: number; y: number; fired: boolean } | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }

  // Leaving the screen mid-animation still commits the check.
  const commitRef = useRef(() => {})
  commitRef.current = () => onToggle(item.id, true)
  useEffect(
    () => () => {
      if (timers.current.length) {
        timers.current.forEach((t) => window.clearTimeout(t))
        commitRef.current()
      }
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
          onToggle(item.id, true)
        },
        show + (reduced ? 0 : COLLAPSE),
      ),
    ]
  }

  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.t)
  }

  const shown = checked || phase !== 'idle'
  const q = formatQty(item.qty, item.unit)
  const rowClass = `row${enter ? ' entering' : ''}${phase === 'collapsing' ? ' collapsing' : ''}${removing ? ' removing' : ''}`

  return (
    <div className={rowClass}>
      <div className="row-inner">
        <div
          ref={ref}
          className={`item${shown ? ' is-checked' : ''}${flash ? ' flash' : ''}`}
          style={{ ['--c' as string]: color }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <button
            type="button"
            className="item-main"
            role="checkbox"
            aria-checked={shown}
            onPointerDown={(e) => {
              cancelPress()
              const p = { x: e.clientX, y: e.clientY, fired: false, t: 0 }
              p.t = window.setTimeout(() => {
                p.fired = true
                feedback('threshold')
                onEdit(item.id)
              }, LONG_PRESS)
              press.current = p
            }}
            onPointerMove={(e) => {
              const p = press.current
              if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) cancelPress()
            }}
            onPointerUp={cancelPress}
            onPointerCancel={cancelPress}
            onClick={() => {
              if (press.current?.fired) {
                press.current = null
                return
              }
              toggle()
            }}
          >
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
            {q && <span className="qty">{q}</span>}
          </button>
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
