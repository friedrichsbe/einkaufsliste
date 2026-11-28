import type { EntrySnapshot, Item, ShoppingList, Template, Trip } from '../domain/types'
import { db, newId } from './db'
import { addParsed, type AddResult } from './items'

/** Keep the history small: the last 100 trips. */
export const MAX_TRIPS = 100

export function snapshot(i: Item): EntrySnapshot {
  return {
    name: i.name,
    categoryId: i.categoryId,
    ...(i.qty !== undefined ? { qty: i.qty } : {}),
    ...(i.unit ? { unit: i.unit } : {}),
  }
}

/** Adds remembered articles to a list (templates, "Wiederholen"): same merge rules as typing them. */
export async function addEntries(listId: string, entries: EntrySnapshot[]): Promise<AddResult[]> {
  return db.transaction('rw', db.items, db.products, db.categories, db.lists, async () => {
    const out: AddResult[] = []
    for (const e of entries) {
      const r = await addParsed(listId, { name: e.name, qty: e.qty, unit: e.unit }, e.categoryId)
      if (r) out.push(r)
    }
    return out
  })
}

/** Undo for addEntries: removes what was newly added (merged quantities stay). */
export async function removeAdded(results: AddResult[]) {
  await db.items.bulkDelete(results.filter((r) => r.kind === 'added').map((r) => r.id))
}

// ---- Templates ----

export async function saveTemplate(name: string, items: Item[]): Promise<string> {
  const id = newId()
  const last = await db.templates.orderBy('position').last()
  const seen = new Set<string>()
  const entries = items
    .filter((i) => !seen.has(i.nameKey) && seen.add(i.nameKey))
    .sort((a, b) => a.createdAt - b.createdAt)
    .map(snapshot)
  await db.templates.add({
    id,
    name: name.trim() || 'Vorlage',
    position: (last?.position ?? -1) + 1,
    createdAt: Date.now(),
    items: entries,
  })
  return id
}

export async function renameTemplate(id: string, name: string) {
  const clean = name.trim()
  if (clean) await db.templates.update(id, { name: clean })
}

export async function updateTemplateItems(id: string, items: EntrySnapshot[]) {
  await db.templates.update(id, { items })
}

export async function deleteTemplate(id: string): Promise<Template | undefined> {
  const t = await db.templates.get(id)
  if (t) await db.templates.delete(id)
  return t
}

export async function restoreTemplate(t: Template) {
  await db.templates.put(t)
}

export async function applyTemplate(listId: string, templateId: string): Promise<AddResult[]> {
  const t = await db.templates.get(templateId)
  return t ? addEntries(listId, t.items) : []
}

// ---- Shopping history ----

/** "Einkauf abschließen": remove the checked items and remember them as a trip. Returns what undo needs. */
export async function finishShopping(list: ShoppingList): Promise<{ removed: Item[]; tripId: string | null }> {
  return db.transaction('rw', db.items, db.trips, async () => {
    const done = (await db.items.where({ listId: list.id }).toArray())
      .filter((i) => i.checkedAt !== null)
      .sort((a, b) => a.checkedAt! - b.checkedAt! || a.createdAt - b.createdAt)
    if (!done.length) return { removed: [], tripId: null }
    await db.items.bulkDelete(done.map((i) => i.id))
    const tripId = newId()
    await db.trips.add({
      id: tripId,
      listId: list.id,
      listName: list.name,
      finishedAt: Date.now(),
      items: done.map(snapshot),
    })
    const count = await db.trips.count()
    if (count > MAX_TRIPS) {
      const old = await db.trips
        .orderBy('finishedAt')
        .limit(count - MAX_TRIPS)
        .primaryKeys()
      await db.trips.bulkDelete(old)
    }
    return { removed: done, tripId }
  })
}

export async function undoFinish(removed: Item[], tripId: string | null) {
  await db.transaction('rw', db.items, db.trips, async () => {
    await db.items.bulkPut(removed)
    if (tripId) await db.trips.delete(tripId)
  })
}

export async function deleteTrip(id: string): Promise<Trip | undefined> {
  const t = await db.trips.get(id)
  if (t) await db.trips.delete(id)
  return t
}

export async function restoreTrip(t: Trip) {
  await db.trips.put(t)
}

export async function repeatTrip(listId: string, tripId: string): Promise<AddResult[]> {
  const t = await db.trips.get(tripId)
  return t ? addEntries(listId, t.items) : []
}
