import { useEffect, useRef, useState } from 'react'
import { feedback } from '../app/feedback'
import { updateItem } from '../data/items'
import { markUsed } from '../data/settings'
import { formatQty, stepQty } from '../domain/parse'
import type { Item } from '../domain/types'
import { IconMinus, IconPlus } from '../ui/icons'

const AUTO_CLOSE = 2500

/**
 * The quantity pill. A tap opens a small − n + stepper right in the row (ROADMAP Etappe 2 #17); it closes by itself
 * after a moment without taps, or when the focus leaves it.
 */
export function QtyPill({ item }: { item: Item }) {
  const [open, setOpen] = useState(false)
  const [bump, setBump] = useState(0)
  const timer = useRef<number | undefined>(undefined)
  const box = useRef<HTMLDivElement>(null)
  const label = formatQty(item.qty, item.unit)

  const arm = () => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(false), AUTO_CLOSE)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])

  if (!label) return null

  const step = (dir: 1 | -1) => {
    const next = stepQty(item.qty, item.unit, dir)
    feedback(dir > 0 ? 'add' : 'uncheck')
    setBump((b) => b + 1)
    void updateItem(item.id, next === undefined ? { qty: undefined, unit: undefined } : { qty: next })
    if (next === undefined) setOpen(false)
    else arm()
  }

  if (!open) {
    return (
      <button
        type="button"
        className="qty-btn"
        aria-label={`Menge ${label} ändern`}
        onClick={() => {
          setOpen(true)
          feedback('threshold')
          void markUsed('qty')
          arm()
          requestAnimationFrame(() => box.current?.querySelector('button')?.focus({ preventScroll: true }))
        }}
      >
        <span className="qty">{label}</span>
      </button>
    )
  }

  return (
    <div
      ref={box}
      className="qty-inline"
      role="group"
      aria-label="Menge"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false)
      }}
    >
      <button type="button" aria-label="Weniger" onClick={() => step(-1)}>
        <IconMinus />
      </button>
      <span className={`num${bump ? ' bump' : ''}`} key={bump}>
        {label}
      </span>
      <button type="button" aria-label="Mehr" onClick={() => step(1)}>
        <IconPlus />
      </button>
    </div>
  )
}
