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

function tone(
  ac: AudioContext,
  at: number,
  from: number,
  to: number,
  dur: number,
  gain = 0.12,
  type: OscillatorType = 'sine',
) {
  const osc = ac.createOscillator()
  const g = ac.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + dur)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(gain, at + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  osc.connect(g).connect(ac.destination)
  osc.start(at)
  osc.stop(at + dur + 0.02)
}

function sound(kind: FeedbackKind) {
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime
  switch (kind) {
    case 'check':
      tone(ac, t, 880, 1320, 0.09, 0.08)
      break
    case 'uncheck':
      tone(ac, t, 1100, 700, 0.08, 0.06)
      break
    case 'add':
      tone(ac, t, 320, 640, 0.11, 0.14)
      break
    case 'delete':
      tone(ac, t, 420, 160, 0.16, 0.1, 'triangle')
      break
    case 'finish':
      tone(ac, t, 660, 660, 0.1, 0.08)
      tone(ac, t + 0.08, 990, 990, 0.14, 0.08)
      break
    case 'celebrate':
      // C – E – G – C: a small fanfare
      ;[523, 659, 784, 1047].forEach((f, i) => tone(ac, t + i * 0.085, f, f, 0.22, 0.09, 'triangle'))
      break
    case 'threshold':
      tone(ac, t, 1500, 1500, 0.03, 0.04)
      break
    case 'poke':
      tone(ac, t, 260, 520, 0.12, 0.1, 'triangle')
      break
    case 'purr':
      tone(ac, t, 110, 95, 0.12, 0.05, 'triangle')
      break
  }
}

export function feedback(kind: FeedbackKind) {
  if (prefs.haptics) haptic(kind)
  if (prefs.sounds) sound(kind)
}
