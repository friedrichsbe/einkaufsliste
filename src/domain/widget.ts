import { formatQty } from './parse'
import { groupOpen } from './share'
import type { Category, Item, ShoppingList } from './types'

/** Rows shown at most in the list widget (it scrolls, but the payload should stay small). */
export const WIDGET_MAX_ITEMS = 60

export interface WidgetItem {
  id: string
  name: string
  /** Formatted quantity ("2", "500 g") or "". */
  qty: string
  /** Aisle colour (#RRGGBB) for the check circle and the aisle label. */
  color: string
  /** Aisle name: the widget prints it above the first item of each aisle. */
  category: string
}

/** Payload for the Android list widget (read by KorbStore / ListWidgetService). Bump `v` on breaking changes. */
export interface WidgetPayload {
  v: 1
  listId: string
  listName: string
  open: number
  total: number
  items: WidgetItem[]
}

export function buildWidgetPayload(list: ShoppingList, items: Item[], categories: Category[]): WidgetPayload {
  const rows: WidgetItem[] = []
  for (const { category, items: group } of groupOpen(items, categories)) {
    for (const i of group) {
      rows.push({
        id: i.id,
        name: i.name,
        qty: formatQty(i.qty, i.unit),
        color: category.color,
        category: category.name,
      })
    }
  }
  return {
    v: 1,
    listId: list.id,
    listName: list.name,
    open: rows.length,
    total: items.length,
    items: rows.slice(0, WIDGET_MAX_ITEMS),
  }
}
