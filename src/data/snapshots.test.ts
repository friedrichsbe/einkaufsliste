import { beforeEach, describe, expect, it } from 'vitest'
import { exportBackup, importBackup } from './backup'
import { db } from './db'
import { addText, setChecked } from './items'
import { createList } from './lists'
import { ensureSeed, getSettings } from './settings'
import {
  applyTemplate,
  deleteTemplate,
  finishShopping,
  MAX_TRIPS,
  removeAdded,
  repeatTrip,
  restoreTemplate,
  saveTemplate,
  undoFinish,
} from './snapshots'

let listId: string
const names = (id = listId) =>
  db.items
    .where({ listId: id })
    .toArray()
    .then((xs) => xs.map((i) => i.name).sort())

beforeEach(async () => {
  await ensureSeed()
  listId = (await getSettings()).lastListId!
})

describe('templates', () => {
  it('saves a list (without check state or duplicates) and applies it to another list', async () => {
    const r = await addText(listId, 'Würstchen\n6 Brötchen\nSenf\nGrillkohle')
    await setChecked(r[2].id, true)
    const tId = await saveTemplate('Grillabend', await db.items.where({ listId }).toArray())
    const t = (await db.templates.get(tId))!
    expect(t.items.map((i) => i.name)).toEqual(['Würstchen', 'Brötchen', 'Senf', 'Grillkohle'])
    expect(t.items[1]).toMatchObject({ qty: 6 })

    const other = await createList('Samstag')
    await addText(other, 'Senf')
    const added = await applyTemplate(other, tId)
    expect(added.map((a) => a.kind)).toEqual(['added', 'added', 'merged', 'added'])
    expect(await names(other)).toEqual(['Brötchen', 'Grillkohle', 'Senf', 'Würstchen'])
    const all = await db.items.where({ listId: other }).toArray()
    expect(all.every((i) => i.checkedAt === null)).toBe(true)

    await removeAdded(added)
    expect(await names(other)).toEqual(['Senf'])
  })

  it('delete can be undone', async () => {
    const tId = await saveTemplate('X', [])
    const t = await deleteTemplate(tId)
    expect(await db.templates.count()).toBe(0)
    await restoreTemplate(t!)
    expect(await db.templates.count()).toBe(1)
  })
})

describe('shopping history', () => {
  it('finishing records a trip; undo brings the items back and drops the trip', async () => {
    const r = await addText(listId, 'Milch\n2 Butter\nBrot')
    await setChecked(r[0].id, true)
    await setChecked(r[1].id, true)
    const list = (await db.lists.get(listId))!
    const { removed, tripId } = await finishShopping(list)
    expect(removed).toHaveLength(2)
    expect(await names()).toEqual(['Brot'])
    const trip = (await db.trips.get(tripId!))!
    expect(trip).toMatchObject({ listName: 'Einkaufsliste' })
    expect(trip.items.map((i) => i.name).sort()).toEqual(['Butter', 'Milch'])

    await undoFinish(removed, tripId)
    expect(await names()).toEqual(['Brot', 'Butter', 'Milch'])
    expect(await db.trips.count()).toBe(0)
  })

  it('repeat puts the trip back on a list, and the history is capped', async () => {
    const r = await addText(listId, 'Kaffee\nHafermilch')
    for (const x of r) await setChecked(x.id, true)
    const { tripId } = await finishShopping((await db.lists.get(listId))!)
    await repeatTrip(listId, tripId!)
    expect(await names()).toEqual(['Hafermilch', 'Kaffee'])

    const trip = (await db.trips.get(tripId!))!
    await db.trips.bulkAdd(Array.from({ length: MAX_TRIPS }, (_, i) => ({ ...trip, id: `old-${i}`, finishedAt: i })))
    const [x] = await addText(listId, 'Tee')
    await setChecked(x.id, true)
    await finishShopping((await db.lists.get(listId))!)
    expect(await db.trips.count()).toBe(MAX_TRIPS)
    expect(await db.trips.get('old-0')).toBeUndefined()
  })

  it('templates and trips survive a backup round trip; old backups without them still import', async () => {
    await saveTemplate('Basis', await db.items.toArray())
    const json = await exportBackup()
    await importBackup(JSON.stringify(json))
    expect(await db.templates.count()).toBe(1)
    const old: Record<string, unknown> = { ...json }
    delete old.templates
    delete old.trips
    await importBackup(JSON.stringify(old))
    expect(await db.templates.count()).toBe(0)
  })
})
