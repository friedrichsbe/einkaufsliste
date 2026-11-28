/**
 * Platform-neutral wrappers. In the Android build (__NATIVE__) the Capacitor implementations in native/bridge.ts are
 * loaded on demand; the web build drops those branches and their imports entirely.
 */

const native = () => (__NATIVE__ ? import('../native/bridge') : null)

export type ShareOutcome = 'shared' | 'copied' | 'cancelled'

export async function shareText(title: string, text: string): Promise<ShareOutcome> {
  const n = native()
  if (n) {
    const bridge = await n
    if (bridge.isNative()) return (await bridge.shareTextNative(title, text)) ? 'shared' : 'cancelled'
  }
  if (navigator.share) {
    try {
      await navigator.share({ title, text })
      return 'shared'
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled'
    }
  }
  await navigator.clipboard.writeText(text)
  return 'copied'
}

export async function saveFile(filename: string, blob: Blob): Promise<boolean> {
  const n = native()
  if (n) {
    const bridge = await n
    if (bridge.isNative()) return bridge.shareFileNative(filename, blob)
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

/** Android: open the soft keyboard for a field focused from code (widget "+", shortcut). */
export function showKeyboard() {
  const n = native()
  if (n) void n.then((b) => b.isNative() && b.showKeyboard())
}

// ---- Voice input (ROADMAP Etappe 4 #21) ----

interface WebSpeech {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

function webSpeechCtor(): (new () => WebSpeech) | undefined {
  const w = window as unknown as {
    SpeechRecognition?: new () => WebSpeech
    webkitSpeechRecognition?: new () => WebSpeech
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

/** Android: speech recognition installed (Google). Browser: Web Speech API where available (Chrome, Edge). */
export async function speechAvailable(): Promise<boolean> {
  const n = native()
  if (n) {
    const b = await n
    if (b.isNative()) return b.speechAvailable()
  }
  return !!webSpeechCtor()
}

export interface SpeechHandlers {
  /** Live transcript while speaking. */
  onPartial?: (text: string) => void
  /** Voice level 0…1 (Android only). */
  onLevel?: (level: number) => void
}

/** A running voice input: `done` resolves with the transcript ('' when cancelled or nothing was understood). */
export interface SpeechSession {
  done: Promise<string>
  /** Stop listening and use what was heard so far. */
  stop(): void
  /** Throw it away. */
  cancel(): void
}

/**
 * Listens once in German (ROADMAP Etappe 5): Android runs the recogniser inside the app (live text and level; without
 * microphone permission it falls back to the system dialog), the browser uses the Web Speech API.
 */
export async function startSpeech(h: SpeechHandlers = {}): Promise<SpeechSession> {
  const n = native()
  if (n) {
    const b = await n
    if (b.isNative()) return b.startSpeechNative(h)
  }
  const Ctor = webSpeechCtor()
  if (!Ctor) return { done: Promise.resolve(''), stop() {}, cancel() {} }
  const rec = new Ctor()
  rec.lang = 'de-DE'
  rec.interimResults = true
  rec.maxAlternatives = 1
  let text = ''
  let cancelled = false
  const done = new Promise<string>((resolve, reject) => {
    rec.onresult = (e) => {
      text = Array.from(e.results)
        .map((r) => r[0]?.transcript ?? '')
        .join(' ')
        .trim()
      h.onPartial?.(text)
    }
    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') resolve(cancelled ? '' : text)
      else reject(new Error(e.error === 'not-allowed' ? 'Kein Zugriff aufs Mikrofon.' : `Spracheingabe: ${e.error}`))
    }
    rec.onend = () => resolve(cancelled ? '' : text)
  })
  rec.start()
  return {
    done,
    stop: () => rec.stop(),
    cancel: () => {
      cancelled = true
      rec.abort()
    },
  }
}

// ---- Barcode scanning (ROADMAP Etappe 6) ----

const WEB_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

/** Android: Google code scanner (Play services). Browser: BarcodeDetector + camera (Chrome on Android). */
export async function scanAvailable(): Promise<boolean> {
  const n = native()
  if (n) {
    const b = await n
    if (b.isNative()) return true
  }
  const BD = (window as unknown as { BarcodeDetector?: { getSupportedFormats(): Promise<string[]> } }).BarcodeDetector
  if (!BD || !navigator.mediaDevices?.getUserMedia) return false
  try {
    const formats = await BD.getSupportedFormats()
    return WEB_FORMATS.some((f) => formats.includes(f))
  } catch {
    return false
  }
}

/**
 * Android only: opens the system scanner and resolves with the code ('' when cancelled). Returns null in the browser,
 * where the scan sheet runs the camera itself (see ScanSheet).
 */
export async function scanNative(): Promise<string | null> {
  const n = native()
  if (n) {
    const b = await n
    if (b.isNative()) return b.scanBarcodeNative()
  }
  return null
}

export const WEB_BARCODE_FORMATS = WEB_FORMATS
