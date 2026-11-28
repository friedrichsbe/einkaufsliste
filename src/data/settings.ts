import { defaultCategories } from '../domain/categories'
import type { AppSettings } from '../domain/types'
import { db, newId } from './db'

export const DEFAULT_SETTINGS: AppSettings = {
  key: 'app',
  theme: 'system',
  lastListId: null,
  checkedCollapsed: false,
  reducedMotion: false,
  haptics: true,
  sounds: false,
  tips: true,
  usedFeatures: [],
}

export async function getSettings(): Promise<AppSettings> {
  return { ...DEFAULT_SETTINGS, ...(await db.settings.get('app')) }
}

export async function updateSettings(patch: Partial<Omit<AppSettings, 'key'>>) {
  await db.transaction('rw', db.settings, async () => {
    const current = await getSettings()
    await db.settings.put({ ...current, ...patch })
  })
}

/** Known used features: most calls are repeats and need no database round trip. */
const usedSeen = new Set<string>()

/** Remembers that a feature was tried, so its tip stops showing (src/list/tips.ts). Cheap to call often. */
export async function markUsed(feature: string) {
  if (usedSeen.has(feature)) return
  usedSeen.add(feature)
  try {
    await db.transaction('rw', db.settings, async () => {
      const current = await getSettings()
      if (current.usedFeatures.includes(feature)) return
      await db.settings.put({ ...current, usedFeatures: [...current.usedFeatures, feature] })
    })
  } catch {
    usedSeen.delete(feature)
  }
}

/** First start (or after a reset): categories, one list, settings. Idempotent. */
export async function ensureSeed() {
  await db.transaction('rw', db.categories, db.lists, db.settings, async () => {
    if ((await db.categories.count()) === 0) await db.categories.bulkAdd(defaultCategories())
    if ((await db.lists.count()) === 0) {
      const now = Date.now()
      const id = newId()
      await db.lists.add({ id, name: 'Einkaufsliste', position: 0, createdAt: now, updatedAt: now })
      const current = await getSettings()
      await db.settings.put({ ...current, lastListId: id })
    }
  })
}
