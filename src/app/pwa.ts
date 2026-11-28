import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'

// A new service worker waits until the user applies it (no surprise reloads while shopping).
let needRefresh = false
let applyUpdate: ((reload?: boolean) => Promise<void>) | null = null
const listeners = new Set<() => void>()

export function initPwa() {
  // The Android app ships its assets inside the APK: no service worker there.
  if (import.meta.env.DEV || __NATIVE__) return
  applyUpdate = registerSW({
    onNeedRefresh: () => {
      needRefresh = true
      listeners.forEach((l) => l())
    },
  })
}

export function applyPwaUpdate() {
  void applyUpdate?.(true)
}

export function useUpdateAvailable(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => needRefresh,
  )
}
