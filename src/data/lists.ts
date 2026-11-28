import type { Item, ShoppingList } from '../domain/types'
import { db, newId } from './db'
import { updateSettings } from './settings'

export async function createList(name: string): Promise<string> {
  const now = Date.now()
  const id = newId()
  const last = await db.lists.orderBy('position').last()
  await db.lists.add({
    id,
    name: name.trim() || 'Neue Liste',
    position: (last?.position ?? -1) + 1,
    createdAt: now,
    updatedAt: now,
  })
  await updateSettings({ lastListId: id })
  return id
}

export async function renameList(id: string, name: string) {
  const clean = name.trim()
  if (clean) await db.lists.update(id, { name: clean, updatedAt: Date.now() })
}

export interface DeletedList {
  list: ShoppingList
  items: Item[]
}

/** Deletes a list with its items. Keeps at least one list around. Returns what is needed for undo. */
export async function deleteList(id: string): Promise<DeletedList | undefined> {
  return db.transaction('rw', db.lists, db.items, db.settings, async () => {
    const list = await db.lists.get(id)
    if (!list) return undefined
    const items = await db.items.where({ listId: id }).toArray()
    await db.items.bulkDelete(items.map((i) => i.id))
    await db.lists.delete(id)
    const rest = await db.lists.orderBy('position').toArray()
    let nextId = rest[0]?.id
    if (!nextId) {
      const now = Date.now()
      nextId = newId()
      await db.lists.add({ id: nextId, name: 'Einkaufsliste', position: 0, createdAt: now, updatedAt: now })
    }
    const s = await db.settings.get('app')
    if (!s || s.lastListId === id) await updateSettings({ lastListId: nextId })
    return { list, items }
  })
}

export async function restoreList(deleted: DeletedList) {
  await db.transaction('rw', db.lists, db.items, db.settings, async () => {
    await db.lists.put(deleted.list)
    await db.items.bulkPut(deleted.items)
    await updateSettings({ lastListId: deleted.list.id })
  })
}
