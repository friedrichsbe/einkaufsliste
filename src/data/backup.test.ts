import { describe, expect, it } from 'vitest'
import { listToText } from '../domain/share'
import { buildWidgetPayload } from '../domain/widget'
import { exportBackup, importBackup } from './backup'
import { db } from './db'
import { addText, setChecked } from './items'
import { createList } from './lists'
import { ensureSeed, getSettings } from './settings'

describe('backup', () => {
  it('round-trips all data', async () => {
    await ensureSeed()
    const listId = (await getSettings()).lastListId!
    await addText(listId, '2 Milch\nBrot')
    const json = JSON.stringify(await exportBackup())
    await db.items.clear()
    await db.products.clear()
    await importBackup(json)
    expect(await db.items.count()).toBe(2)
    expect(await db.products.count()).toBe(2)
  })

  it('rejects foreign files', async () => {
    await expect(importBackup('{"hello":1}')).rejects.toThrow(/kein Korb-Backup/)
    await expect(importBackup('nope')).rejects.toThrow(/kein gültiges JSON/)
  })
})

describe('share text', () => {
  it('groups by aisle in walking order with emoji headers', async () => {
    await ensureSeed()
    const listId = (await getSettings()).lastListId!
    await addText(listId, 'Spülmittel\n2 Milch\nBananen')
    const text = listToText('Wocheneinkauf', await db.items.toArray(), await db.categories.toArray())
    expect(text).toBe(
      '🛒 Wocheneinkauf\n\n🥬 Obst & Gemüse\n▫️ Bananen\n\n🧀 Kühlregal\n▫️ 2 Milch\n\n🧽 Haushalt\n▫️ Spülmittel',
    )
  })

  it('can include the basket, and pasting a shared list back gives the same articles', async () => {
    await ensureSeed()
    const listId = (await getSettings()).lastListId!
    const [bread] = await addText(listId, 'Brot\n500 g Hack')
    await setChecked(bread.id, true)
    const text = listToText('Liste', await db.items.toArray(), await db.categories.toArray(), { includeDone: true })
    expect(text).toContain('✅ Im Korb\n✓ Brot')
    const other = await createList('Kopie')
    const added = await addText(other, text)
    expect(added.map((r) => r.name).sort()).toEqual(['Brot', 'Hack'])
    const hack = await db.items.where({ listId: other, nameKey: 'hack' }).first()
    expect(hack).toMatchObject({ qty: 500, unit: 'g' })
  })
})

describe('widget payload', () => {
  it('lists open items in walking order with aisle colour and formatted quantity', async () => {
    await ensureSeed()
    const listId = (await getSettings()).lastListId!
    const [, milk] = await addText(listId, 'Spülmittel\n2 Milch\nBananen')
    await setChecked(milk.id, true)
    const lists = await db.lists.orderBy('position').toArray()
    const p = buildWidgetPayload(lists, listId, await db.items.toArray(), await db.categories.toArray())!
    expect(p).toMatchObject({ v: 2, currentListId: listId })
    const mine = p.lists.find((l) => l.listId === listId)!
    expect(mine).toMatchObject({ open: 2, total: 3 })
    expect(mine.items.map((i) => [i.name, i.category])).toEqual([
      ['Bananen', 'Obst & Gemüse'],
      ['Spülmittel', 'Haushalt'],
    ])
    expect(mine.items[0].color).toMatch(/^#[0-9A-F]{6}$/i)
  })

  it('carries every list, so a widget can be pinned to one, and falls back to the first list', async () => {
    await ensureSeed()
    const listId = (await getSettings()).lastListId!
    await addText(listId, 'Milch')
    const second = { id: 'drogerie', name: 'Drogerie', position: 5, createdAt: 1, updatedAt: 1 }
    await db.lists.add(second)
    await addText(second.id, 'Zahnpasta\nShampoo')
    const lists = await db.lists.orderBy('position').toArray()
    const p = buildWidgetPayload(lists, 'gone', await db.items.toArray(), await db.categories.toArray())!
    expect(p.currentListId).toBe(lists[0].id)
    expect(p.lists.find((l) => l.listId === 'drogerie')).toMatchObject({ listName: 'Drogerie', open: 2, total: 2 })
    expect(p.lists.find((l) => l.listId === listId)?.items.map((i) => i.name)).toEqual(['Milch'])
    expect(buildWidgetPayload([], null, [], [])).toBeNull()
  })
})
