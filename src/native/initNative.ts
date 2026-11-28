import { App } from '@capacitor/app'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { SplashScreen } from '@capacitor/splash-screen'
import { applyPending, syncWidget, watchNative } from './korbBridge'

/** Entry point for everything Android-only. Loaded lazily from main.tsx, only in the native build. */
export async function initNative() {
  if (!Capacitor.isNativePlatform()) return
  const root = document.documentElement
  root.classList.add('native')

  // System bar icons follow the app theme (light icons on the dark theme and vice versa).
  const applyBars = () => {
    const dark = root.dataset.theme === 'dark'
    void SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
  }
  applyBars()
  new MutationObserver(applyBars).observe(root, { attributes: true, attributeFilter: ['data-theme'] })

  // Back button: close the top sheet, then the keyboard/suggestions, then go back a page, then leave the app.
  void App.addListener('backButton', () => {
    const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]')
    const top = dialogs[dialogs.length - 1]
    if (top) {
      top.close()
      return
    }
    const active = document.activeElement
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
      active.blur()
      return
    }
    const hash = location.hash.replace(/^#/, '')
    if (hash && hash !== '/') history.back()
    else void App.minimizeApp()
  })

  // Widgets, shortcuts, share target (Etappe 3): keep the widget fresh, pick up what happened outside the app.
  watchNative()
  void applyPending()
  void App.addListener('resume', () => void applyPending())
  void App.addListener('pause', () => void syncWidget(true))

  requestAnimationFrame(() => void SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {}))
}
