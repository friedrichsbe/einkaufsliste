import { useId } from 'react'

/**
 * The Korb character: a little wicker basket with a face (docs/ROADMAP.md, Etappe 1 #7 and Etappe 5).
 * Colours come from CSS tokens (--basket*, --leaf, --cheek, --ink), so it works in light and dark.
 *   sleepy    – empty list, dozing with floating "z"
 *   waiting   – awake, looking up expectantly (blinks now and then)
 *   happy     – everything is in the basket: full of groceries, hopping, sparkles
 *   surprised – just woken up by a tap
 *   petted    – eyes shut with pleasure, little hearts
 *   listening – head tilted, sound arcs follow the voice level (--level, 0…1)
 * `fill` (0…1) decides how many groceries peek out of the basket; happy is always full.
 */
export type BuddyMood = 'sleepy' | 'waiting' | 'happy' | 'surprised' | 'petted' | 'listening'

const INK = 'var(--ink)'

function OpenEyes({ look = 0 }: { look?: number }) {
  return (
    <g className="eyes">
      <ellipse cx="64" cy="90" rx="3.6" ry="4.6" fill={INK} />
      <ellipse cx="96" cy="90" rx="3.6" ry="4.6" fill={INK} />
      <circle cx="65.3" cy={88.4 + look} r="1.3" fill="#fff" />
      <circle cx="97.3" cy={88.4 + look} r="1.3" fill="#fff" />
    </g>
  )
}

function Face({ mood }: { mood: BuddyMood }) {
  return (
    <g>
      {mood === 'waiting' && (
        <>
          <OpenEyes />
          <path d="M74 100q6 5 12 0" stroke={INK} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </>
      )}
      {mood === 'listening' && (
        <>
          <OpenEyes look={-1.4} />
          <ellipse className="mouth-talk" cx="80" cy="101" rx="3.2" ry="2.4" fill={INK} />
        </>
      )}
      {mood === 'sleepy' && (
        <>
          <path
            d="M58 90q6 4.5 12 0M90 90q6 4.5 12 0"
            stroke={INK}
            strokeWidth="2.6"
            fill="none"
            strokeLinecap="round"
          />
          <ellipse cx="80" cy="101" rx="2.6" ry="2.2" fill={INK} />
        </>
      )}
      {mood === 'surprised' && (
        <>
          <circle cx="64" cy="89" r="5.4" fill={INK} />
          <circle cx="96" cy="89" r="5.4" fill={INK} />
          <circle cx="66" cy="87" r="1.8" fill="#fff" />
          <circle cx="98" cy="87" r="1.8" fill="#fff" />
          <ellipse cx="80" cy="103" rx="3.6" ry="4.6" fill={INK} />
        </>
      )}
      {mood === 'petted' && (
        <>
          <path d="M58 91q6-6 12 0M90 91q6-6 12 0" stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <path d="M72 99q8 8 16 0" stroke={INK} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        </>
      )}
      {mood === 'happy' && (
        <>
          <path d="M58 92q6-7 12 0M90 92q6-7 12 0" stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <path d="M70 98q10 13 20 0z" fill={INK} />
          <path d="M75 102.5q5 3.6 10 0" stroke="var(--cheek)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </>
      )}
      <ellipse cx="53" cy="99" rx="6" ry="3.4" fill="var(--cheek)" opacity={mood === 'petted' ? 0.9 : 0.55} />
      <ellipse cx="107" cy="99" rx="6" ry="3.4" fill="var(--cheek)" opacity={mood === 'petted' ? 0.9 : 0.55} />
    </g>
  )
}

/**
 * Groceries peeking out of the basket. Listed in the order they appear as the basket fills; drawn back to front
 * (`z`). A piece that appears pops in (CSS .piece).
 */
const PIECES: Array<{ id: string; z: number; el: React.ReactNode }> = [
  {
    id: 'apple',
    z: 4,
    el: (
      <>
        <circle cx="86" cy="50" r="13" fill="#e2574a" />
        <path d="M86 38c0-4 2-7 5-8" stroke="var(--basket-dark)" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M88 36c4-5 10-4 11-3c-2 4-7 5-11 3z" fill="var(--leaf)" />
        <ellipse cx="81" cy="46" rx="3" ry="4.5" fill="#fff" opacity="0.35" />
      </>
    ),
  },
  {
    id: 'milk',
    z: 3,
    el: (
      <>
        <path d="M58 34h17v28H58z" fill="#f5f2ea" />
        <path d="M58 34l3-8h11l3 8z" fill="#e4dfd2" />
        <path d="M58 44h17v8H58z" fill="#5b8fd1" />
        <rect x="63" y="22" width="7" height="4" rx="1" fill="#5b8fd1" />
      </>
    ),
  },
  {
    id: 'carrot',
    z: 2,
    el: (
      <g transform="rotate(18 112 40)">
        <path d="M106 62 112 22 118 62z" fill="#f08a3a" />
        <path d="M112 22c-6-8-3-12 0-14c3 2 6 6 0 14zM112 22c2-8 8-10 11-9c-1 4-5 8-11 9z" fill="var(--leaf)" />
      </g>
    ),
  },
  {
    id: 'lemon',
    z: 5,
    el: (
      <>
        <ellipse cx="118" cy="55" rx="10" ry="7.5" fill="#f2c94c" />
        <ellipse cx="114" cy="52.5" rx="3" ry="1.8" fill="#fff" opacity="0.4" />
      </>
    ),
  },
  {
    id: 'baguette',
    z: 1,
    el: (
      <g transform="rotate(-24 52 40)">
        <rect x="40" y="14" width="18" height="52" rx="9" fill="#e2b46c" />
        <path d="M44 24l10-4M44 34l10-4M44 44l10-4" stroke="#b98436" strokeWidth="2.2" strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: 'bottle',
    z: 0,
    el: (
      <>
        <rect x="93" y="26" width="15" height="36" rx="5" fill="#5d9b6a" />
        <rect x="97" y="12" width="7" height="16" rx="2" fill="#5d9b6a" />
        <rect x="96.5" y="9" width="8" height="5" rx="1.5" fill="#c94f3f" />
        <rect x="96" y="32" width="3" height="18" rx="1.5" fill="#fff" opacity="0.3" />
      </>
    ),
  },
]

/** How many grocery pieces a fill level shows: anything checked shows at least one. */
function piecesFor(fill: number): number {
  if (fill <= 0) return 0
  return Math.max(1, Math.min(PIECES.length, Math.round(fill * PIECES.length)))
}

function Groceries({ count }: { count: number }) {
  const shown = PIECES.slice(0, count).sort((a, b) => a.z - b.z)
  return (
    <g>
      {shown.map((p, i) => (
        <g key={p.id} className="piece" style={{ ['--i' as string]: i }}>
          {p.el}
        </g>
      ))}
    </g>
  )
}

/** The position sits on a wrapper: the twinkle animation replaces the path's own transform. */
function Sparkle({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        className="twinkle"
        style={{ animationDelay: `${delay}s` }}
        d="M0-7C1-2 2-1 7 0C2 1 1 2 0 7C-1 2-2 1-7 0C-2-1-1-2 0-7z"
        fill="var(--basket-light)"
      />
    </g>
  )
}

function Heart({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        className="heart"
        d="M0 4C-6-1-7-6-3.5-7.5C-1.5-8.3 0-6.8 0-5.5C0-6.8 1.5-8.3 3.5-7.5C7-6 6-1 0 4z"
        fill="#e2574a"
      />
    </g>
  )
}

/** Sound arcs left and right of the basket while listening; their size follows --level. */
function SoundArcs() {
  return (
    <g className="arcs" stroke="var(--accent)" strokeWidth="3" fill="none" strokeLinecap="round">
      <path className="arc a1" d="M12 78q-6 12 0 24" />
      <path className="arc a2" d="M4 72q-9 18 0 36" />
      <path className="arc a1" d="M148 78q6 12 0 24" />
      <path className="arc a2" d="M156 72q9 18 0 36" />
    </g>
  )
}

export interface BuddyProps {
  mood: BuddyMood
  /** 0…1: how full the basket is (ignored for happy, which is always full). */
  fill?: number
  cheer?: boolean
  className?: string
}

export function Buddy({ mood, fill = 0, cheer = false, className = '' }: BuddyProps) {
  // Several Korbs can be on screen (list end + listening bubble): each needs its own clip path id.
  const clip = `buddy-body${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const pieces = mood === 'happy' ? PIECES.length : piecesFor(fill)
  return (
    <svg
      className={`buddy ${mood}${cheer ? ' cheer' : ''} ${className}`}
      viewBox="0 0 160 140"
      width="160"
      height="140"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clip}>
          <path d="M24 60h112a6 6 0 0 1 5.8 7.5l-12.6 48.5a10 10 0 0 1-9.7 7.5H41.5a10 10 0 0 1-9.7-7.5L19.2 67.5A6 6 0 0 1 24 60z" />
        </clipPath>
      </defs>
      <ellipse cx="80" cy="131" rx="48" ry="5" fill={INK} opacity="0.08" />
      {mood === 'happy' && (
        <>
          <Sparkle x={22} y={30} />
          <Sparkle x={140} y={24} s={0.8} delay={0.5} />
          <Sparkle x={146} y={66} s={0.6} delay={1} />
        </>
      )}
      {mood === 'sleepy' && (
        <g className="zz" fill="var(--muted)" fontFamily="var(--font)" fontWeight="700">
          <text x="118" y="38" fontSize="14">
            z
          </text>
          <text x="128" y="26" fontSize="11">
            z
          </text>
          <text x="136" y="16" fontSize="9">
            z
          </text>
        </g>
      )}
      {mood === 'surprised' && (
        <text
          className="bang"
          x="132"
          y="34"
          fontSize="22"
          fontWeight="800"
          fill="var(--accent)"
          fontFamily="var(--font)"
        >
          !
        </text>
      )}
      {mood === 'petted' && (
        <g className="hearts">
          <Heart x={26} y={44} />
          <Heart x={136} y={36} s={0.8} />
          <Heart x={142} y={70} s={0.6} />
        </g>
      )}
      {mood === 'listening' && <SoundArcs />}
      <g className="float">
        <g className="body">
          {/* handle */}
          <path
            d="M38 62C38 16 122 16 122 62"
            stroke="var(--basket-dark)"
            strokeWidth="7"
            fill="none"
            strokeLinecap="round"
          />
          <path d="M80 23c5-9 16-11 21-9c-2 8-12 13-21 9z" fill="var(--leaf)" />
          <path d="M80 23c6-3 11-5 17-7" stroke="var(--basket-dark)" strokeWidth="1.4" fill="none" opacity="0.5" />
          <Groceries count={pieces} />
          {/* body with weave */}
          <g clipPath={`url(#${clip})`}>
            <rect x="16" y="58" width="128" height="70" fill="var(--basket)" />
            <path d="M16 80h128M16 102h128M16 124h128" stroke="var(--basket-dark)" strokeWidth="2" opacity="0.35" />
            <path
              d="M44 62v66M62 62v66M80 62v66M98 62v66M116 62v66"
              stroke="var(--basket-light)"
              strokeWidth="1.6"
              opacity="0.35"
            />
          </g>
          {/* rim */}
          <rect x="18" y="54" width="124" height="13" rx="6.5" fill="var(--basket-light)" />
          <path d="M26 60.5h108" stroke="var(--basket-dark)" strokeWidth="1.6" strokeDasharray="5 5" opacity="0.4" />
          <Face mood={mood} />
        </g>
      </g>
    </svg>
  )
}
