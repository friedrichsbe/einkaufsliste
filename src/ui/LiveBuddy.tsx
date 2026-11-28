import { useEffect, useRef, useState } from 'react'
import { feedback } from '../app/feedback'
import { markUsed } from '../data/settings'
import { Buddy, type BuddyMood } from './Buddy'

/** Sideways travel (px) with at least one change of direction that counts as stroking. */
const PET_TRAVEL = 50
const TAP_SLOP = 8
const SURPRISE_MS = 750
const PET_LINGER_MS = 1200
const PURR_EVERY_MS = 260

interface Props {
  mood: BuddyMood
  fill?: number
  cheer?: boolean
  /** Changes whenever something lands in the basket: a little catch hop. */
  catchKey?: number
  className?: string
}

/**
 * The Korb you can touch (docs/ROADMAP.md, Etappe 5): a tap wakes it (or makes it hop), stroking it sideways makes it
 * purr. The wrapper carries `.buddy-live`, which the list page excludes from its list-switch swipe.
 */
export function LiveBuddy({ mood, fill, cheer, catchKey = 0, className = '' }: Props) {
  const [awake, setAwake] = useState(false)
  const [react, setReact] = useState<'surprised' | 'petted' | null>(null)
  const [boing, setBoing] = useState(0)
  const [caught, setCaught] = useState(false)
  const g = useRef<{
    x: number
    y: number
    lastX: number
    dir: number
    travel: number
    turns: number
    petting: boolean
    purrAt: number
  } | null>(null)
  const timer = useRef(0)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  // Catch hop when an item lands in the basket (not on first render).
  const lastCatch = useRef(catchKey)
  useEffect(() => {
    if (catchKey === lastCatch.current) return
    const grew = catchKey > lastCatch.current
    lastCatch.current = catchKey
    if (!grew) return
    setCaught(true)
    const t = window.setTimeout(() => setCaught(false), 520)
    return () => window.clearTimeout(t)
  }, [catchKey])

  const later = (ms: number, fn: () => void) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(fn, ms)
  }

  const shown: BuddyMood = react ?? (mood === 'sleepy' && awake ? 'waiting' : mood)

  const tap = () => {
    if (mood === 'sleepy' && !awake) {
      feedback('poke')
      setReact('surprised')
      setAwake(true)
      void markUsed('wake')
      later(SURPRISE_MS, () => setReact(null))
      return
    }
    feedback('poke')
    setBoing((b) => b + 1)
  }

  return (
    <div
      className={`buddy-live${boing ? ` boing-${boing % 2}` : ''}${caught ? ' caught' : ''} ${className}`}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        g.current = {
          x: e.clientX,
          y: e.clientY,
          lastX: e.clientX,
          dir: 0,
          travel: 0,
          turns: 0,
          petting: false,
          purrAt: 0,
        }
      }}
      onPointerMove={(e) => {
        const s = g.current
        if (!s) return
        const dx = e.clientX - s.lastX
        if (Math.abs(dx) < 2) return
        const dir = Math.sign(dx)
        if (s.dir && dir !== s.dir) s.turns++
        s.dir = dir
        s.travel += Math.abs(dx)
        s.lastX = e.clientX
        if (!s.petting && s.travel > PET_TRAVEL && s.turns >= 1) {
          s.petting = true
          setAwake(true)
          void markUsed('pet')
          window.clearTimeout(timer.current)
          setReact('petted')
        }
        if (s.petting && e.timeStamp - s.purrAt > PURR_EVERY_MS) {
          s.purrAt = e.timeStamp
          feedback('purr')
        }
      }}
      onPointerUp={(e) => {
        const s = g.current
        g.current = null
        if (!s) return
        if (s.petting) later(PET_LINGER_MS, () => setReact(null))
        else if (Math.hypot(e.clientX - s.x, e.clientY - s.y) < TAP_SLOP && s.travel < TAP_SLOP) tap()
      }}
      onPointerCancel={() => {
        if (g.current?.petting) later(PET_LINGER_MS, () => setReact(null))
        g.current = null
      }}
    >
      <Buddy mood={shown} fill={fill} cheer={cheer} />
    </div>
  )
}
