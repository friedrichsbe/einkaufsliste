import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { liveQuery } from 'dexie'
import { dispatchAppAction, type AppAction } from '../app/actions'
import { db } from '../data/db'
import { getSettings } from '../data/settings'
import { buildWidgetPayload, type WidgetPayload } from '../domain/widget'

/** Custom native plugin: android/app/src/main/java/dev/kiste/korb/KorbBridgePlugin.kt */
interface KorbBridgePlugin {
  updateWidget(options: { payload: string | null }): Promise<void>
  takePending(): Promise<{ checks: Array<{ id: string; at: number }>; action: AppAction | null }>
  setListShortcuts(options: { lists: Array<{ id: string; name: string }> }): Promise<void>
  addListener(event: 'appAction', cb: () => void): Promise<PluginListenerHandle>
}

const KorbBridge = registerPlugin<KorbBridgePlugin>('KorbBridge')

async function currentPayload(): Promise<WidgetPayload | null> {
  const { lastListId } = await getSettings()
  const list = (lastListId && (await db.lists.get(lastListId))) || (await db.lists.orderBy('position').first())
  if (!list) return null
  const [items, categories] = await Promise.all([
    db.items.where({ listId: list.id }).toArray(),
    db.categories.toArray(),
  ])
  return buildWidgetPayload(list, items, categories)
}

let lastPayload: string | undefined

async function push(payload: WidgetPayload | null, force = false) {
  const json = payload ? JSON.stringify(payload) : null
  const key = json ?? 'null'
  if (!force && key === lastPayload) return
  lastPayload = key
  try {
    await KorbBridge.updateWidget({ payload: json })
  } catch (e) {
    lastPayload = undefined // retry next time
    console.warn('Widget update failed', e)
  }
}

export async function syncWidget(force = false) {
  window.clearTimeout(debounce)
  await push(await currentPayload(), force)
}

/**
 * Bursts of changes (a paste, several checks) become one widget update: Android 16 defers widget updates while the
 * launcher is in the background and was seen to deliver a stale one out of a quick series.
 */
const DEBOUNCE_MS = 400
let debounce: number | undefined
function pushSoon(payload: WidgetPayload | null) {
  window.clearTimeout(debounce)
  debounce = window.setTimeout(() => void push(payload), DEBOUNCE_MS)
}

/**
 * Widget checks and launch actions that happened while the web app was not looking. Checks apply to items that are
 * still open (an item deleted meanwhile is simply skipped); then the widget gets the fresh state.
 */
export async function applyPending() {
  try {
    const { checks, action } = await KorbBridge.takePending()
    if (checks?.length) {
      // One transaction (one live-query round, one widget update); keep the time of the tap in the widget.
      await db.transaction('rw', db.items, async () => {
        for (const c of checks) {
          const item = await db.items.get(c.id)
          if (item && item.checkedAt === null) await db.items.update(c.id, { checkedAt: c.at || Date.now() })
        }
      })
      await syncWidget(true)
    }
    if (action) dispatchAppAction(action)
  } catch (e) {
    console.warn('Pending native actions failed', e)
  }
}

/** Keeps the widget and the launcher shortcuts in step with the data (identical payloads are not resent). */
export function watchNative(): () => void {
  const widget = liveQuery(currentPayload).subscribe({
    next: (p) => pushSoon(p),
    error: (e) => console.warn('Widget watch failed', e),
  })
  let lastLists = ''
  const shortcuts = liveQuery(() => db.lists.orderBy('position').toArray()).subscribe({
    next: (lists) => {
      const data = lists.map((l) => ({ id: l.id, name: l.name }))
      const key = JSON.stringify(data)
      if (key === lastLists) return
      lastLists = key
      void KorbBridge.setListShortcuts({ lists: data }).catch(() => {})
    },
  })
  void KorbBridge.addListener('appAction', () => void applyPending())
  return () => {
    widget.unsubscribe()
    shortcuts.unsubscribe()
  }
}
