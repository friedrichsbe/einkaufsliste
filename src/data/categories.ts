import { CUSTOM_COLORS, OTHER } from '../domain/categories'
import { db, newId } from './db'

export async function addCategory(name: string): Promise<string | undefined> {
  const clean = name.trim()
  if (!clean) return undefined
  const all = await db.categories.orderBy('position').toArray()
  const custom = all.filter((c) => !c.builtin).length
  const id = newId()
  // New aisles go just before "Sonstiges", which stays last unless moved.
  const other = all.find((c) => c.id === OTHER)
  const position = other ? other.position : all.length
  await db.transaction('rw', db.categories, async () => {
    if (other) await db.categories.update(OTHER, { position: other.position + 1 })
    await db.categories.add({
      id,
      name: clean,
      position,
      builtin: false,
      color: CUSTOM_COLORS[custom % CUSTOM_COLORS.length],
    })
  })
  await normalizePositions()
  return id
}

export async function renameCategory(id: string, name: string) {
  const clean = name.trim()
  if (clean) await db.categories.update(id, { name: clean })
}

/** Moves a category one step up (-1) or down (+1) in the walking order. */
export async function moveCategory(id: string, dir: -1 | 1) {
  await db.transaction('rw', db.categories, async () => {
    const all = await db.categories.orderBy('position').toArray()
    const i = all.findIndex((c) => c.id === id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= all.length) return
    ;[all[i], all[j]] = [all[j], all[i]]
    await db.categories.bulkPut(all.map((c, k) => ({ ...c, position: k })))
  })
}

/** Only user-made categories can be deleted; their items and remembered articles move to "Sonstiges". */
export async function deleteCategory(id: string) {
  await db.transaction('rw', db.categories, db.items, db.products, async () => {
    const cat = await db.categories.get(id)
    if (!cat || cat.builtin) return
    await db.items.where({ categoryId: id }).modify({ categoryId: OTHER })
    await db.products.filter((p) => p.categoryId === id).modify({ categoryId: OTHER })
    await db.categories.delete(id)
  })
  await normalizePositions()
}

async function normalizePositions() {
  await db.transaction('rw', db.categories, async () => {
    const all = await db.categories.orderBy('position').toArray()
    await db.categories.bulkPut(all.map((c, k) => ({ ...c, position: k })))
  })
}
