import { describe, expect, it } from 'vitest'
import { exportBackup, importBackup } from './backup'
import { db } from './db'
import { addText } from './items'
import { ensureSeed, getSettings } from './settings'
import { listToText } from '../domain/share'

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
  it('groups by category in walking order', async () => {
    await ensureSeed()
    const listId = (await getSettings()).lastListId!
    await addText(listId, 'Spülmittel\n2 Milch\nBananen')
    const text = listToText('Wocheneinkauf', await db.items.toArray(), await db.categories.toArray())
    expect(text).toBe('Wocheneinkauf\n\nObst & Gemüse\n• Bananen\n\nKühlregal\n• 2 Milch\n\nHaushalt\n• Spülmittel')
  })
})
