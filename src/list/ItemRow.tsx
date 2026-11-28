import { memo, useEffect, useRef, useState } from 'react'
import { tick } from '../app/platform'
import { formatQty } from '../domain/parse'
import type { Item } from '../domain/types'
import { IconCheck, IconPencil } from '../ui/icons'

const COMMIT_DELAY = 350
const LONG_PRESS = 500

interface Props {
  item: Item
  color?: string
  flash?: boolean
  onToggle: (id: string, checked: boolean) => void
  onEdit: (id: string) => void
}

/**
 * Tap = check (visual first, written after a short pause so the row does not jump away under the finger; a second tap
 * in that pause cancels). Long press or the pencil = edit.
 */
export const ItemRow = memo(function ItemRow({ item, color, flash, onToggle, onEdit }: Props) {
  const checked = item.checkedAt !== null
  const [pending, setPending] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const press = useRef<{ t: number; x: number; y: number; fired: boolean } | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  // Leaving the screen mid-pause still commits the check.
  const commitRef = useRef(() => {})
  commitRef.current = () => onToggle(item.id, true)
  useEffect(
    () => () => {
      if (timer.current !== undefined) {
        window.clearTimeout(timer.current)
        commitRef.current()
      }
    },
    [],
  )

  useEffect(() => {
    if (flash) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [flash])

  const toggle = () => {
    if (checked) {
      onToggle(item.id, false)
      return
    }
    if (pending) {
      window.clearTimeout(timer.current)
      timer.current = undefined
      setPending(false)
      return
    }
    setPending(true)
    tick()
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      onToggle(item.id, true)
    }, COMMIT_DELAY)
  }

  const cancelPress = () => {
    if (press.current) window.clearTimeout(press.current.t)
  }

  const shown = checked || pending
  const q = formatQty(item.qty, item.unit)

  return (
    <div
      ref={ref}
      className={`item${shown ? ' is-checked' : ''}${pending ? ' leaving' : ''}${flash ? ' flash' : ''}`}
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
        <span className="check" style={{ ['--c' as string]: color }}>
          <IconCheck />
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
  )
})
