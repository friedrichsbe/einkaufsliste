export type Id = string

export interface ShoppingList {
  id: Id
  name: string
  position: number
  createdAt: number
  updatedAt: number
}

export interface Item {
  id: Id
  listId: Id
  name: string
  /** Normalised name (see normalizeName): duplicate detection and product lookup. */
  nameKey: string
  qty?: number
  unit?: string
  note?: string
  categoryId: Id
  /** null = still open. */
  checkedAt: number | null
  createdAt: number
}

/** A remembered article ("gelernter Artikel"): what the user bought before and where it belongs. */
export interface Product {
  nameKey: string
  name: string
  categoryId: Id
  useCount: number
  lastUsedAt: number
  qty?: number
  unit?: string
}

export interface Category {
  id: Id
  name: string
  position: number
  builtin: boolean
  color: string
}

export type Theme = 'system' | 'light' | 'dark'

export interface AppSettings {
  key: 'app'
  theme: Theme
  lastListId: Id | null
  checkedCollapsed: boolean
  /** "Weniger Animationen" */
  reducedMotion: boolean
  haptics: boolean
  sounds: boolean
}
