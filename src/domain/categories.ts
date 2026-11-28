import type { Category } from './types'

export const OTHER = 'other'

/** Built-in aisles, in a typical walk through a German supermarket. Ids are stable (catalog and backups use them). */
export const BUILTIN_CATEGORIES: ReadonlyArray<Omit<Category, 'position' | 'builtin'>> = [
  { id: 'produce', name: 'Obst & Gemüse', color: '#3FA34D' },
  { id: 'bakery', name: 'Brot & Backwaren', color: '#C08A3E' },
  { id: 'dairy', name: 'Kühlregal', color: '#3D8BD9' },
  { id: 'meat', name: 'Fleisch & Fisch', color: '#D0503F' },
  { id: 'frozen', name: 'Tiefkühl', color: '#36AEC2' },
  { id: 'staples', name: 'Grundnahrung', color: '#9A7B52' },
  { id: 'breakfast', name: 'Frühstück', color: '#D4AF2A' },
  { id: 'baking', name: 'Gewürze & Backen', color: '#D9822B' },
  { id: 'snacks', name: 'Süßes & Snacks', color: '#D6578A' },
  { id: 'drinks', name: 'Getränke', color: '#5B6CD6' },
  { id: 'drugstore', name: 'Drogerie', color: '#9B5CC9' },
  { id: 'household', name: 'Haushalt', color: '#6F7F8C' },
  { id: OTHER, name: 'Sonstiges', color: '#9AA0A0' },
]

export function defaultCategories(): Category[] {
  return BUILTIN_CATEGORIES.map((c, i) => ({ ...c, position: i, builtin: true }))
}

/** Colours offered for user-made categories (cycled). */
export const CUSTOM_COLORS = ['#2E9C8F', '#B5651D', '#7A8B2E', '#C2477A', '#4A73B8', '#8C6BB1']
