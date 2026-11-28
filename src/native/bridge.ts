import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import type { FeedbackKind } from '../app/feedback'
import type { SpeechHandlers, SpeechSession } from '../app/platform'
import { Keyboard } from '@capacitor/keyboard'
import { Share } from '@capacitor/share'

/** Runtime gate: a native build opened in a plain browser stays on the web code paths. */
export const isNative = () => Capacitor.isNativePlatform()

const cancelled = (e: unknown) => /cancel/i.test(String((e as Error)?.message ?? e))

export async function shareTextNative(title: string, text: string): Promise<boolean> {
  try {
    await Share.share({ title, text, dialogTitle: title })
    return true
  } catch (e) {
    if (cancelled(e)) return false
    throw e
  }
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',', 2)[1] ?? '')
    reader.onerror = () => reject(reader.error ?? new Error('Datei konnte nicht gelesen werden'))
    reader.readAsDataURL(blob)
  })
}

/** An <a download> does nothing reliable in the WebView: write to the cache and hand it to the share sheet. */
export async function shareFileNative(filename: string, blob: Blob): Promise<boolean> {
  const { uri } = await Filesystem.writeFile({
    path: `exports/${filename}`,
    data: await toBase64(blob),
    directory: Directory.Cache,
    recursive: true,
  })
  try {
    await Share.share({ title: filename, files: [uri], dialogTitle: filename })
    return true
  } catch (e) {
    if (cancelled(e)) return false
    throw e
  }
}

/** Graded haptics: light ticks for small things, notifications for bigger moments. */
export function haptic(kind: FeedbackKind) {
  const run = (): Promise<void> => {
    switch (kind) {
      case 'check':
      case 'add':
        return Haptics.impact({ style: ImpactStyle.Light })
      case 'uncheck':
      case 'threshold':
      case 'purr':
        return Haptics.selectionChanged()
      case 'poke':
        return Haptics.impact({ style: ImpactStyle.Light })
      case 'delete':
        return Haptics.impact({ style: ImpactStyle.Medium })
      case 'finish':
        return Haptics.notification({ type: NotificationType.Success })
      case 'celebrate':
        return Haptics.notification({ type: NotificationType.Success }).then(() =>
          new Promise<void>((r) => setTimeout(r, 160)).then(() => Haptics.impact({ style: ImpactStyle.Heavy })),
        )
    }
  }
  void run().catch(() => {})
}

/** A focus() from code does not open the soft keyboard in the WebView; ask for it explicitly. */
export function showKeyboard() {
  void Keyboard.show().catch(() => {})
}

interface SpeechPlugin {
  speechAvailable(): Promise<{ available: boolean }>
  listen(): Promise<{ text: string }>
  stopListening(): Promise<void>
  cancelListening(): Promise<void>
  addListener(event: 'speechPartial', cb: (d: { text: string }) => void): Promise<PluginListenerHandle>
  addListener(event: 'speechLevel', cb: (d: { level: number }) => void): Promise<PluginListenerHandle>
}
const KorbSpeech = registerPlugin<SpeechPlugin>('KorbBridge')

export async function speechAvailable(): Promise<boolean> {
  try {
    return (await KorbSpeech.speechAvailable()).available
  } catch {
    return false
  }
}

/** In-app recogniser (KorbBridgePlugin.listen): live partial text and voice level as events. */
export async function startSpeechNative(h: SpeechHandlers): Promise<SpeechSession> {
  const subs = await Promise.all([
    KorbSpeech.addListener('speechPartial', (d) => h.onPartial?.(d.text ?? '')),
    KorbSpeech.addListener('speechLevel', (d) => h.onLevel?.(d.level ?? 0)),
  ])
  const done = KorbSpeech.listen()
    .then((r) => r.text ?? '')
    .finally(() => subs.forEach((s) => void s.remove()))
  return {
    done,
    stop: () => void KorbSpeech.stopListening().catch(() => {}),
    cancel: () => void KorbSpeech.cancelListening().catch(() => {}),
  }
}

interface ScanPlugin {
  scanBarcode(): Promise<{ code: string }>
}
const KorbScan = registerPlugin<ScanPlugin>('KorbBridge')

/** Google code scanner: its own camera screen, no camera permission for the app. '' when cancelled. */
export async function scanBarcodeNative(): Promise<string> {
  return (await KorbScan.scanBarcode()).code ?? ''
}
