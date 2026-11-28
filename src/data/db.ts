import Dexie, { type EntityTable } from 'dexie'
import type { AppSettings, Category, Item, Product, ShoppingList, Template, Trip } from '../domain/types'

export class KorbDb extends Dexie {
  lists!: EntityTable<ShoppingList, 'id'>
  items!: EntityTable<Item, 'id'>
  products!: EntityTable<Product, 'nameKey'>
  categories!: EntityTable<Category, 'id'>
  settings!: EntityTable<AppSettings, 'key'>
  templates!: EntityTable<Template, 'id'>
  trips!: EntityTable<Trip, 'id'>

  constructor(name = 'korb') {
    super(name)
    this.version(1).stores({
      lists: 'id, position',
      items: 'id, listId, nameKey, categoryId, [listId+nameKey]',
      products: 'nameKey, useCount, lastUsedAt',
      categories: 'id, position',
      settings: 'key',
    })
    // v2 (Etappe 4): templates and the shopping history.
    this.version(2).stores({
      templates: 'id, position',
      trips: 'id, finishedAt, listId',
    })
  }
}

export let db = new KorbDb()

/** Tests swap in an isolated database. */
export function setDatabase(instance: KorbDb) {
  db = instance
}

export const newId = () => crypto.randomUUID()
