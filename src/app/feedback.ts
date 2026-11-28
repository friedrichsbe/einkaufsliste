/**
 * Haptics, sounds and the motion preference in one place (docs/ROADMAP.md, Etappe 1 #13–15).
 * The app shell pushes the user's settings in via setFeedbackPrefs(); everything else just calls feedback(kind).
 */

export type FeedbackKind =
  | 'check'
  | 'uncheck'
  | 'add'
  | 'delete'
  | 'finish'
  | 'celebrate'
  | 'threshold'
  /** Tapping the Korb. */
  | 'poke'
  /** Stroking the Korb: repeated while the finger moves. */
  | 'purr'

interface Prefs {
  haptics: boolean
  sounds: boolean
  reducedMotion: boolean
}

let prefs: Prefs = { haptics: true, sounds: false, reducedMotion: false }

export function setFeedbackPrefs(next: Prefs) {
  prefs = next
}

/** App setting or OS setting: skip particles, confetti and other decoration. */
export function motionReduced(): boolean {
  return prefs.reducedMotion || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
}

const native = () => (__NATIVE__ ? import('../native/bridge') : null)

/** Vibration patterns for the web build (Android Chrome); the native build uses the platform haptics. */
const WEB_PATTERN: Record<FeedbackKind, number | number[]> = {
  check: 12,
  uncheck: 8,
  add: 10,
  delete: [14, 40, 10],
  finish: [10, 50, 10],
  celebrate: [16, 60, 16, 60, 30],
  threshold: 6,
  poke: 14,
  purr: [5, 25, 5],
}

function haptic(kind: FeedbackKind) {
  const n = native()
  if (n) {
    void n.then((b) => {
      if (b.isNative()) b.haptic(kind)
      else navigator.vibrate?.(WEB_PATTERN[kind])
    })
    return
  }
  navigator.vibrate?.(WEB_PATTERN[kind])
}

// ---- Sounds: tiny synthesised blips (no audio files) ----

let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

// Notes of C major pentatonic: whatever plays together or in a row always sounds consonant.
const C4 = 261.63
const E4 = 329.63
const G4 = 392
const A4 = 440
const C5 = 523.25
const D5 = 587.33
const E5 = 659.25
const G5 = 783.99
const A5 = 880
const C6 = 1046.5

/**
 * One soft, bell-like note: a sine with a quiet octave on top, gentle attack, long exponential fade, through a
 * low-pass filter (no clicks, no harsh highs).
 */
function note(ac: AudioContext, at: number, freq: number, dur: number, gain = 0.05) {
  const out = ac.createGain()
  const filter = ac.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 2400
  out.gain.setValueAtTime(0.0001, at)
  out.gain.linearRampToValueAtTime(gain, at + 0.018)
  out.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  out.connect(filter).connect(ac.destination)
  for (const [mult, level] of [
    [1, 1],
    [2, 0.18],
  ] as const) {
    const osc = ac.createOscillator()
    const g = ac.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq * mult, at)
    g.gain.value = level
    osc.connect(g).connect(out)
    osc.start(at)
    osc.stop(at + dur + 0.05)
  }
}

function sound(kind: FeedbackKind) {
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime + 0.005
  switch (kind) {
    case 'check':
      note(ac, t, E5, 0.22, 0.045)
      note(ac, t + 0.07, G5, 0.3, 0.04)
      break
    case 'uncheck':
      note(ac, t, G5, 0.18, 0.03)
      note(ac, t + 0.06, E5, 0.24, 0.028)
      break
    case 'add':
      note(ac, t, C5, 0.32, 0.05)
      note(ac, t + 0.01, G5, 0.28, 0.015)
      break
    case 'delete':
      note(ac, t, A4, 0.22, 0.04)
      note(ac, t + 0.08, E4, 0.34, 0.04)
      break
    case 'finish':
      ;[C5, E5, G5].forEach((f, i) => note(ac, t + i * 0.09, f, 0.45, 0.04))
      break
    case 'celebrate':
      ;[C5, E5, G5, C6].forEach((f, i) => note(ac, t + i * 0.1, f, i === 3 ? 0.9 : 0.5, 0.04))
      note(ac, t + 0.3, C4, 0.9, 0.025)
      break
    case 'threshold':
      note(ac, t, A5, 0.08, 0.015)
      break
    case 'poke':
      note(ac, t, D5, 0.2, 0.04)
      note(ac, t + 0.05, A5, 0.22, 0.02)
      break
    case 'purr':
      note(ac, t, G4, 0.16, 0.018)
      break
  }
}

export function feedback(kind: FeedbackKind) {
  if (prefs.haptics) haptic(kind)
  if (prefs.sounds) sound(kind)
}
