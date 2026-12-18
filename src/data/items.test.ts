import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { addCategory, deleteCategory } from './categories'
import { addText, clearChecked, restoreItems, setChecked, updateItem } from './items'
import { createList, deleteList, restoreList } from './lists'
import { frequent, suggest } from './products'
import { ensureSeed, getSettings } from './settings'

let listId: string

beforeEach(async () => {
  await ensureSeed()
  listId = (await getSettings()).lastListId!
})

const items = () => db.items.where({ listId }).toArray()

describe('adding', () => {
  it('parses quantity, categorises and uses the catalogue spelling', async () => {
    await addText(listId, '2 milch')
    const [i] = await items()
    expect(i).toMatchObject({ name: 'Milch', qty: 2, categoryId: 'dairy', checkedAt: null })
  })

  it('adds one item per pasted line', async () => {
    const r = await addText(listId, '- Brot\n- 500g Hack\n- Spülmittel')
    expect(r.map((x) => x.kind)).toEqual(['added', 'added', 'added'])
    expect((await items()).map((i) => i.categoryId).sort()).toEqual(['bakery', 'household', 'meat'])
  })

  it('merges duplicates: same unit adds up', async () => {
    await addText(listId, '2 Milch')
    const [r] = await addText(listId, 'Milch x3')
    expect(r.kind).toBe('merged')
    const all = await items()
    expect(all).toHaveLength(1)
    expect(all[0].qty).toBe(5)
  })

  it('brings a checked item back instead of duplicating it', async () => {
    const [a] = await addText(listId, 'Butter')
    await setChecked(a.id, true)
    const [b] = await addText(listId, 'butter')
    expect(b).toMatchObject({ kind: 'reopened', id: a.id })
    expect((await db.items.get(a.id))!.checkedAt).toBeNull()
  })

  it('learns a corrected category for next time', async () => {
    const [a] = await addText(listId, 'Kombucha')
    expect((await db.items.get(a.id))!.categoryId).toBe('other')
    await updateItem(a.id, { categoryId: 'drinks' })
    const other = await createList('Zweite')
    await addText(other, 'kombucha')
    const [k] = await db.items.where({ listId: other }).toArray()
    expect(k).toMatchObject({ name: 'Kombucha', categoryId: 'drinks' })
  })

  it('clears quantity and note with undefined/empty', async () => {
    const [a] = await addText(listId, '2 Äpfel')
    await updateItem(a.id, { note: 'Elstar' })
    await updateItem(a.id, { qty: undefined, unit: undefined, note: '' })
    const i = (await db.items.get(a.id))!
    expect(i.qty).toBeUndefined()
    expect(i.note).toBeUndefined()
  })
})

describe('finishing', () => {
  it('clearChecked removes only checked items and can be undone', async () => {
    const r = await addText(listId, 'A\nB\nC')
    await setChecked(r[0].id, true)
    await setChecked(r[2].id, true)
    const removed = await clearChecked(listId)
    expect(removed).toHaveLength(2)
    expect((await items()).map((i) => i.name)).toEqual(['B'])
    await restoreItems(removed)
    expect(await items()).toHaveLength(3)
  })
})

describe('lists', () => {
  it('deleting the last list leaves a fresh one, undo restores it', async () => {
    await addText(listId, 'Milch')
    const deleted = await deleteList(listId)
    expect(await db.lists.count()).toBe(1)
    expect((await getSettings()).lastListId).not.toBe(listId)
    await restoreList(deleted!)
    expect((await getSettings()).lastListId).toBe(listId)
    expect(await items()).toHaveLength(1)
  })
})

describe('categories', () => {
  it('new categories go before Sonstiges; deleting moves items to Sonstiges', async () => {
    const id = (await addCategory('Asia-Laden'))!
    const order = (await db.categories.orderBy('position').toArray()).map((c) => c.id)
    expect(order.at(-1)).toBe('other')
    expect(order.at(-2)).toBe(id)
    const [a] = await addText(listId, 'Reispapier')
    await updateItem(a.id, { categoryId: id })
    await deleteCategory(id)
    expect((await db.items.get(a.id))!.categoryId).toBe('other')
  })
})

describe('suggestions', () => {
  it('ranks remembered articles before the catalogue and skips open items', async () => {
    await addText(listId, 'Milchschnitte')
    const products = await db.products.toArray()
    const s = suggest('milch', products, new Set())
    expect(s[0]).toMatchObject({ name: 'Milchschnitte', source: 'product' })
    expect(s.some((x) => x.name === 'Milch')).toBe(true)
    expect(suggest('milch', products, new Set(['milchschnitte']))[0].name).not.toBe('Milchschnitte')
  })

  it('frequent falls back to staples without history', () => {
    const f = frequent([], new Set(['milch']))
    expect(f.length).toBeGreaterThan(5)
    expect(f.some((x) => x.key === 'milch')).toBe(false)
  })
})

describe('barcodes', () => {
  it('renames and forgets a remembered code', async () => {
    const { rememberBarcode, renameBarcode, deleteBarcode, findBarcode } = await import('./barcodes')
    await rememberBarcode('4006381333931', 'Stabilo')
    await renameBarcode('4006381333931', '  Textmarker ')
    expect((await findBarcode('4006381333931'))?.name).toBe('Textmarker')
    await renameBarcode('4006381333931', '   ')
    expect((await findBarcode('4006381333931'))?.name).toBe('Textmarker')
    expect((await deleteBarcode('4006381333931'))?.name).toBe('Textmarker')
    expect(await findBarcode('4006381333931')).toBeUndefined()
  })
})

describe('notes in brackets', () => {
  it('keeps the article, stores the note and combines notes on merge', async () => {
    await addText(listId, 'Deo (WF)')
    await addText(listId, 'deo (Sulingen)')
    await addText(listId, 'Deo (WF)')
    const all = await items()
    expect(all).toHaveLength(1)
    expect(all[0]).toMatchObject({ name: 'Deo', note: 'WF, Sulingen' })
  })
})
