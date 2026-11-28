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
