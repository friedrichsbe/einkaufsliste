import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { getSettings } from './settings'

export const useSettings = () => useLiveQuery(() => getSettings(), [])
export const useCategories = () => useLiveQuery(() => db.categories.orderBy('position').toArray(), [])
export const useLists = () => useLiveQuery(() => db.lists.orderBy('position').toArray(), [])
export const useItems = (listId: string | undefined) =>
  useLiveQuery(() => (listId ? db.items.where({ listId }).toArray() : []), [listId])
export const useProducts = () => useLiveQuery(() => db.products.toArray(), [])

/** Open item count per list, for the list switcher. */
export const useOpenCounts = () =>
  useLiveQuery(async () => {
    const counts = new Map<string, number>()
    await db.items.each((i) => {
      if (i.checkedAt === null) counts.set(i.listId, (counts.get(i.listId) ?? 0) + 1)
    })
    return counts
  }, [])
export const useTemplates = () => useLiveQuery(() => db.templates.orderBy('position').toArray(), [])
export const useTrips = () => useLiveQuery(() => db.trips.orderBy('finishedAt').reverse().toArray(), [])
export const useBarcodes = () =>
  useLiveQuery(async () => (await db.barcodes.toArray()).sort((a, b) => b.updatedAt - a.updatedAt), [])
