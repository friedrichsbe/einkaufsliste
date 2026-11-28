import { useState } from 'react'

const COLORS = ['#3FA34D', '#D4AF2A', '#D0503F', '#3D8BD9', '#D6578A', '#D9822B', '#9B5CC9', '#4CC38A']

function makePieces() {
  return Array.from({ length: 42 }, (_, i) => ({
    x: `${Math.random() * 100}%`,
    dx: `${(Math.random() - 0.5) * 120}px`,
    r: `${(Math.random() - 0.5) * 900}deg`,
    d: `${1300 + Math.random() * 900}ms`,
    delay: `${Math.random() * 260}ms`,
    c: COLORS[i % COLORS.length],
  }))
}

/** One-shot confetti rain (mounted with a fresh key per celebration, removed by the parent). */
export function Confetti() {
  const [pieces] = useState(makePieces)
  return (
    <div className="confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <i
          key={i}
          style={{
            ['--x' as string]: p.x,
            ['--dx' as string]: p.dx,
            ['--r' as string]: p.r,
            ['--d' as string]: p.d,
            ['--delay' as string]: p.delay,
            ['--c' as string]: p.c,
          }}
        />
      ))}
    </div>
  )
}
