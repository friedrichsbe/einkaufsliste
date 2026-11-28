/**
 * The Korb character: a little wicker basket with a face (docs/ROADMAP.md, Etappe 1 #7).
 * Colours come from CSS tokens (--basket*, --leaf, --cheek, --ink), so it works in light and dark.
 *   sleepy  – empty list, dozing with floating "z"
 *   waiting – empty list, looking up expectantly
 *   happy   – everything is in the basket: full of groceries, hopping, sparkles
 */
export type BuddyMood = 'sleepy' | 'waiting' | 'happy'

const INK = 'var(--ink)'

function Face({ mood }: { mood: BuddyMood }) {
  return (
    <g>
      {mood === 'waiting' && (
        <>
          <ellipse cx="64" cy="90" rx="3.6" ry="4.6" fill={INK} />
          <ellipse cx="96" cy="90" rx="3.6" ry="4.6" fill={INK} />
          <circle cx="65.3" cy="88.4" r="1.3" fill="#fff" />
          <circle cx="97.3" cy="88.4" r="1.3" fill="#fff" />
          <path d="M74 100q6 5 12 0" stroke={INK} strokeWidth="2.6" fill="none" strokeLinecap="round" />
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
      {mood === 'happy' && (
        <>
          <path d="M58 92q6-7 12 0M90 92q6-7 12 0" stroke={INK} strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <path d="M70 98q10 13 20 0z" fill={INK} />
          <path d="M75 102.5q5 3.6 10 0" stroke="var(--cheek)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </>
      )}
      <ellipse cx="53" cy="99" rx="6" ry="3.4" fill="var(--cheek)" opacity="0.55" />
      <ellipse cx="107" cy="99" rx="6" ry="3.4" fill="var(--cheek)" opacity="0.55" />
    </g>
  )
}

/** Groceries peeking out of the basket (happy mood). */
function Groceries() {
  return (
    <g>
      {/* baguette */}
      <g transform="rotate(-24 52 40)">
        <rect x="40" y="14" width="18" height="52" rx="9" fill="#e2b46c" />
        <path d="M44 24l10-4M44 34l10-4M44 44l10-4" stroke="#b98436" strokeWidth="2.2" strokeLinecap="round" />
      </g>
      {/* carrot */}
      <g transform="rotate(18 112 40)">
        <path d="M106 62 112 22 118 62z" fill="#f08a3a" />
        <path d="M112 22c-6-8-3-12 0-14c3 2 6 6 0 14zM112 22c2-8 8-10 11-9c-1 4-5 8-11 9z" fill="var(--leaf)" />
      </g>
      {/* apple */}
      <circle cx="86" cy="50" r="13" fill="#e2574a" />
      <path d="M86 38c0-4 2-7 5-8" stroke="var(--basket-dark)" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M88 36c4-5 10-4 11-3c-2 4-7 5-11 3z" fill="var(--leaf)" />
      <ellipse cx="81" cy="46" rx="3" ry="4.5" fill="#fff" opacity="0.35" />
    </g>
  )
}

function Sparkle({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      className="twinkle"
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0-7C1-2 2-1 7 0C2 1 1 2 0 7C-1 2-2 1-7 0C-2-1-1-2 0-7z"
      fill="var(--basket-light)"
    />
  )
}

export function Buddy({ mood, cheer = false }: { mood: BuddyMood; cheer?: boolean }) {
  return (
    <svg
      className={`buddy ${mood}${cheer ? ' cheer' : ''}`}
      viewBox="0 0 160 140"
      width="160"
      height="140"
      aria-hidden="true"
    >
      <defs>
        <clipPath id="buddy-body">
          <path d="M24 60h112a6 6 0 0 1 5.8 7.5l-12.6 48.5a10 10 0 0 1-9.7 7.5H41.5a10 10 0 0 1-9.7-7.5L19.2 67.5A6 6 0 0 1 24 60z" />
        </clipPath>
      </defs>
      <ellipse cx="80" cy="131" rx="48" ry="5" fill={INK} opacity="0.08" />
      {mood === 'happy' && (
        <>
          <Sparkle x={22} y={30} />
          <Sparkle x={140} y={24} s={0.8} />
          <Sparkle x={146} y={66} s={0.6} />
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
      <g className="float">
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
        {mood === 'happy' && <Groceries />}
        {/* body with weave */}
        <g clipPath="url(#buddy-body)">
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
    </svg>
  )
}
