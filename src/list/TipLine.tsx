import { useState } from 'react'
import { feedback } from '../app/feedback'
import { pickTip, type Tip } from './tips'

/** One tip under the Korb; tapping it shows the next (docs/ROADMAP.md, Etappe 5). */
export function TipLine({ used }: { used: readonly string[] }) {
  const [tip, setTip] = useState<Tip | undefined>(() => pickTip(used, __NATIVE__))
  if (!tip) return null
  return (
    <button
      type="button"
      className="tip"
      aria-label={`Tipp: ${tip.text} – antippen für den nächsten`}
      onClick={() => {
        feedback('threshold')
        setTip(pickTip(used, __NATIVE__, tip.id))
      }}
    >
      <span className="tip-label" aria-hidden="true">
        Tipp
      </span>
      <span key={tip.id} className="tip-text">
        {tip.text}
      </span>
    </button>
  )
}
