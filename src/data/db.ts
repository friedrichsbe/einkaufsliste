import Dexie, { type EntityTable } from 'dexie'
import type { AppSettings, Category, Item, Product, ShoppingList } from '../domain/types'

export class KorbDb extends Dexie {
  lists!: EntityTable<ShoppingList, 'id'>
  items!: EntityTable<Item, 'id'>
  products!: EntityTable<Product, 'nameKey'>
  categories!: EntityTable<Category, 'id'>
  settings!: EntityTable<AppSettings, 'key'>

  constructor(name = 'korb') {
    super(name)
    this.version(1).stores({
      lists: 'id, position',
      items: 'id, listId, nameKey, categoryId, [listId+nameKey]',
      products: 'nameKey, useCount, lastUsedAt',
      categories: 'id, position',
      settings: 'key',
    })
  }
}

export let db = new KorbDb()

/** Tests swap in an isolated database. */
export function setDatabase(instance: KorbDb) {
  db = instance
}

export const newId = () => crypto.randomUUID()
