import { useEffect, useRef, useState } from 'react'
import { Buddy } from '../ui/Buddy'
import { Confetti } from './Celebration'

/** Must match the CSS timeline (.finish-scene). */
const UNPACK_AT = 750
const LEAVE_AT = 2300
const DONE_AT = 2650

/**
 * The reward after "Einkauf abschließen": the full Korb hops in, the groceries fly out one by one, then it fades into
 * the fresh list. Covers the data change underneath; a tap skips it.
 */
export function FinishScene({ count, onDone }: { count: number; onDone: () => void }) {
  const [phase, setPhase] = useState<'full' | 'unpack' | 'leave'>('full')
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])

  useEffect(() => {
    const timers = [
      window.setTimeout(() => setPhase('unpack'), UNPACK_AT),
      window.setTimeout(() => setPhase('leave'), LEAVE_AT),
      window.setTimeout(() => done.current(), DONE_AT),
    ]
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [])

  return (
    <div className={`finish-scene ${phase}`} role="status" onClick={onDone}>
      <div className="finish-stage">
        <Buddy mood="happy" />
        <h2>Schön eingekauft!</h2>
        <p>{count} Artikel im Verlauf</p>
      </div>
      <Confetti />
    </div>
  )
}
