import { categorize } from '../domain/categorize'
import { CATALOG_ENTRIES } from '../domain/categorize'
import { OTHER } from '../domain/categories'
import { normalizeName, parseEntry, splitLines, type ParsedEntry } from '../domain/parse'
import { isShareHeader } from '../domain/share'
import type { Item } from '../domain/types'
import { db, newId } from './db'
import { rememberProduct } from './products'

export type AddResult = { kind: 'added' | 'merged' | 'reopened'; id: string; name: string }

const catalogNames = new Map(CATALOG_ENTRIES.map((e) => [e.key, e.name]))

/** German nouns start upper-case; keep whatever the user typed otherwise. */
function displayName(raw: string): string {
  return raw.charAt(0).toLocaleUpperCase('de-DE') + raw.slice(1)
}

async function existingCategory(id: string | undefined): Promise<string | undefined> {
  if (!id) return undefined
  return (await db.categories.get(id)) ? id : undefined
}

/** Adds one parsed entry to a list, merging with an existing item of the same name. */
export async function addParsed(listId: string, entry: ParsedEntry, categoryHint?: string): Promise<AddResult | null> {
  const typed = entry.name.trim()
  if (!typed) return null
  const nameKey = normalizeName(typed)
  return db.transaction('rw', db.items, db.products, db.categories, db.lists, async () => {
    const now = Date.now()
    const existing = await db.items.where({ listId, nameKey }).first()
    if (existing) {
      const patch: Partial<Item> = {}
      if (entry.qty !== undefined) {
        if (existing.checkedAt === null && existing.qty !== undefined && (existing.unit ?? '') === (entry.unit ?? '')) {
          patch.qty = Math.round((existing.qty + entry.qty) * 100) / 100
        } else {
          patch.qty = entry.qty
          patch.unit = entry.unit
        }
      }
      // "Deo (WF)" then "Deo (Sulingen)": one article, both notes.
      if (entry.note) {
        const have = (existing.note ?? '').split(', ').filter(Boolean)
        if (!have.includes(entry.note)) patch.note = [...have, entry.note].join(', ')
      }
      const reopened = existing.checkedAt !== null
      if (reopened) patch.checkedAt = null
      await db.items.update(existing.id, patch)
      await rememberProduct({ ...existing, ...patch })
      await db.lists.update(listId, { updatedAt: now })
      return { kind: reopened ? 'reopened' : 'merged', id: existing.id, name: existing.name }
    }
    const product = await db.products.get(nameKey)
    const name = product?.name ?? catalogNames.get(nameKey) ?? displayName(typed)
    const categoryId =
      (await existingCategory(categoryHint)) ?? (await existingCategory(product?.categoryId)) ?? categorize(name)
    const item: Item = {
      id: newId(),
      listId,
      name,
      nameKey,
      categoryId: (await existingCategory(categoryId)) ?? OTHER,
      checkedAt: null,
      createdAt: now,
      ...(entry.qty !== undefined ? { qty: entry.qty } : {}),
      ...(entry.unit ? { unit: entry.unit } : {}),
      ...(entry.note ? { note: entry.note } : {}),
    }
    await db.items.add(item)
    await rememberProduct(item)
    await db.lists.update(listId, { updatedAt: now })
    return { kind: 'added', id: item.id, name }
  })
}

/** Free text from the add bar: one entry, or several when lines were pasted. */
export async function addText(listId: string, text: string): Promise<AddResult[]> {
  const all = splitLines(text)
  // A pasted Korb share text: skip its title and aisle headers (a single typed line is always an article).
  const lines = all.length > 1 ? all.filter((l) => !isShareHeader(l)) : all
  // One transaction for the whole paste: one live-query update instead of one per line.
  return db.transaction('rw', db.items, db.products, db.categories, db.lists, async () => {
    const results: AddResult[] = []
    for (const line of lines) {
      const r = await addParsed(listId, parseEntry(line))
      if (r) results.push(r)
    }
    return results
  })
}

export async function setChecked(id: string, checked: boolean) {
  await db.items.update(id, { checkedAt: checked ? Date.now() : null })
}

export async function updateItem(
  id: string,
  patch: Partial<Pick<Item, 'name' | 'qty' | 'unit' | 'note' | 'categoryId'>>,
) {
  await db.transaction('rw', db.items, db.products, async () => {
    const item = await db.items.get(id)
    if (!item) return
    const next: Item = { ...item, ...patch }
    if (patch.name !== undefined) {
      const name = patch.name.trim()
      if (!name) return
      next.name = name
      next.nameKey = normalizeName(name)
    }
    // Explicit undefined clears the field (Dexie keeps undefined keys otherwise).
    for (const k of ['qty', 'unit', 'note'] as const) {
      if (k in patch && (patch[k] === undefined || patch[k] === '')) delete next[k]
    }
    await db.items.put(next)
    // The category (and spelling) the user picks is what they want next time.
    if (patch.categoryId !== undefined || patch.name !== undefined) await rememberProduct(next, { count: false })
  })
}

export async function deleteItem(id: string): Promise<Item | undefined> {
  const item = await db.items.get(id)
  if (item) await db.items.delete(id)
  return item
}

/** Removes all checked items of a list ("Einkauf abschließen"); returns them for undo. */
export async function clearChecked(listId: string): Promise<Item[]> {
  return db.transaction('rw', db.items, async () => {
    const done = (await db.items.where({ listId }).toArray()).filter((i) => i.checkedAt !== null)
    await db.items.bulkDelete(done.map((i) => i.id))
    return done
  })
}

export async function restoreItems(items: Item[]) {
  await db.items.bulkPut(items)
}
