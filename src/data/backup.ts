import { z } from 'zod'
import { db } from './db'
import { ensureSeed } from './settings'

export const FORMAT_VERSION = 1

const list = z.object({
  id: z.string(),
  name: z.string(),
  position: z.number(),
  createdAt: z.number(),
  updatedAt: z.number(),
})
const item = z.object({
  id: z.string(),
  listId: z.string(),
  name: z.string(),
  nameKey: z.string(),
  qty: z.number().optional(),
  unit: z.string().optional(),
  note: z.string().optional(),
  categoryId: z.string(),
  checkedAt: z.number().nullable(),
  createdAt: z.number(),
})
const product = z.object({
  nameKey: z.string(),
  name: z.string(),
  categoryId: z.string(),
  useCount: z.number(),
  lastUsedAt: z.number(),
  qty: z.number().optional(),
  unit: z.string().optional(),
})
const category = z.object({
  id: z.string(),
  name: z.string(),
  position: z.number(),
  builtin: z.boolean(),
  color: z.string(),
})
const settings = z.object({
  key: z.literal('app'),
  theme: z.enum(['system', 'light', 'dark']),
  lastListId: z.string().nullable(),
  checkedCollapsed: z.boolean(),
  // Added in v0.2: older backups lack them.
  reducedMotion: z.boolean().default(false),
  haptics: z.boolean().default(true),
  sounds: z.boolean().default(false),
  // Added in v0.6.
  tips: z.boolean().default(true),
  usedFeatures: z.array(z.string()).default([]),
})

const entry = z.object({
  name: z.string(),
  qty: z.number().optional(),
  unit: z.string().optional(),
  categoryId: z.string().optional(),
})
const barcode = z.object({
  code: z.string(),
  name: z.string(),
  updatedAt: z.number(),
})
const template = z.object({
  id: z.string(),
  name: z.string(),
  position: z.number(),
  createdAt: z.number(),
  items: z.array(entry),
})
const trip = z.object({
  id: z.string(),
  listId: z.string(),
  listName: z.string(),
  finishedAt: z.number(),
  items: z.array(entry),
})

export const backupSchema = z.object({
  app: z.literal('korb'),
  formatVersion: z.literal(FORMAT_VERSION),
  exportedAt: z.string(),
  lists: z.array(list),
  items: z.array(item),
  products: z.array(product),
  categories: z.array(category),
  settings: z.array(settings),
  // Added in v0.5: older backups lack them.
  templates: z.array(template).default([]),
  trips: z.array(trip).default([]),
  // Added in v0.7.
  barcodes: z.array(barcode).default([]),
})

export type Backup = z.infer<typeof backupSchema>

export async function exportBackup(): Promise<Backup> {
  return db.transaction(
    'r',
    [db.lists, db.items, db.products, db.categories, db.settings, db.templates, db.trips, db.barcodes],
    async () => ({
      app: 'korb' as const,
      formatVersion: FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      lists: await db.lists.toArray(),
      items: await db.items.toArray(),
      products: await db.products.toArray(),
      categories: await db.categories.toArray(),
      settings: await db.settings.toArray(),
      templates: await db.templates.toArray(),
      trips: await db.trips.toArray(),
      barcodes: await db.barcodes.toArray(),
    }),
  )
}

export function backupFilename(date = new Date()) {
  return `korb-backup-${date.toISOString().slice(0, 10)}.json`
}

/** Replaces all data with the backup. Throws a readable error if the file is not a Korb backup. */
export async function importBackup(json: string) {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    throw new Error('Die Datei ist kein gültiges JSON.')
  }
  const parsed = backupSchema.safeParse(raw)
  if (!parsed.success) throw new Error('Die Datei ist kein Korb-Backup oder beschädigt.')
  const b = parsed.data
  await db.transaction(
    'rw',
    [db.lists, db.items, db.products, db.categories, db.settings, db.templates, db.trips, db.barcodes],
    async () => {
      await Promise.all([
        db.lists.clear(),
        db.items.clear(),
        db.products.clear(),
        db.categories.clear(),
        db.settings.clear(),
        db.templates.clear(),
        db.trips.clear(),
        db.barcodes.clear(),
      ])
      await db.lists.bulkAdd(b.lists)
      await db.items.bulkAdd(b.items)
      await db.products.bulkAdd(b.products)
      await db.categories.bulkAdd(b.categories)
      await db.settings.bulkAdd(b.settings)
      await db.templates.bulkAdd(b.templates)
      await db.trips.bulkAdd(b.trips)
      await db.barcodes.bulkAdd(b.barcodes)
    },
  )
  await ensureSeed()
}
