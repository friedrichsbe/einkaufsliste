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
  abort(): void
}

function webSpeechCtor(): (new () => WebSpeech) | undefined {
  const w = window as unknown as {
    SpeechRecognition?: new () => WebSpeech
    webkitSpeechRecognition?: new () => WebSpeech
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

/** Android: the system speech dialog (Google). Browser: Web Speech API where available (Chrome, Edge). */
export async function speechAvailable(): Promise<boolean> {
  const n = native()
  if (n) {
    const b = await n
    if (b.isNative()) return b.speechAvailable()
  }
  return !!webSpeechCtor()
}

/** Listens once in German; resolves with the transcript ('' when cancelled or nothing was understood). */
export async function recognizeSpeech(): Promise<string> {
  const n = native()
  if (n) {
    const b = await n
    if (b.isNative()) return b.recognizeSpeech('Was brauchst du?')
  }
  const Ctor = webSpeechCtor()
  if (!Ctor) return ''
  return new Promise((resolve, reject) => {
    const rec = new Ctor()
    rec.lang = 'de-DE'
    rec.interimResults = false
    rec.maxAlternatives = 1
    let text = ''
    rec.onresult = (e) => {
      text = Array.from(e.results)
        .map((r) => r[0]?.transcript ?? '')
        .join(' ')
    }
    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') resolve('')
      else reject(new Error(e.error === 'not-allowed' ? 'Kein Zugriff aufs Mikrofon.' : `Spracheingabe: ${e.error}`))
    }
    rec.onend = () => resolve(text)
    rec.start()
  })
}
