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
  /** Rotating tips under the Korb (Etappe 5). */
  tips: boolean
  /** Features the user has tried once: their tips drop out of the rotation (src/list/tips.ts). */
  usedFeatures: string[]
}

/** An article as stored in templates and the shopping history (no list, no check state). */
export interface EntrySnapshot {
  name: string
  qty?: number
  unit?: string
  categoryId?: Id
}

/** "Vorlage": a reusable set of articles, e.g. "Grundbedarf" or "Grillabend". */
export interface Template {
  id: Id
  name: string
  position: number
  createdAt: number
  items: EntrySnapshot[]
}

/** One finished shopping trip ("Einkauf abschließen"), for the history and "Wiederholen". */
export interface Trip {
  id: Id
  listId: Id
  listName: string
  finishedAt: number
  items: EntrySnapshot[]
}

/** A scanned barcode and the name the user chose for it (Etappe 6): the next scan adds it right away. */
export interface BarcodeEntry {
  code: string
  name: string
  updatedAt: number
}
