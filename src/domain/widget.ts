import { formatQty } from './parse'
import { groupOpen } from './share'
import type { Category, Item, ShoppingList } from './types'

/** Rows per list shown at most in the widgets (they scroll, but the payload should stay small). */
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

export interface WidgetList {
  listId: string
  listName: string
  open: number
  total: number
  items: WidgetItem[]
}

/**
 * Payload for the Android widgets (read by KorbStore / ListWidgetService). All lists, so a widget can be pinned to
 * one; widgets that follow the app show `currentListId`. Bump `v` on breaking changes (KorbStore still reads v1).
 */
export interface WidgetPayload {
  v: 2
  currentListId: string
  lists: WidgetList[]
}

export function buildWidgetList(list: ShoppingList, items: Item[], categories: Category[]): WidgetList {
  const rows: WidgetItem[] = []
  const own = items.filter((i) => i.listId === list.id)
  for (const { category, items: group } of groupOpen(own, categories)) {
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
    listId: list.id,
    listName: list.name,
    open: rows.length,
    total: own.length,
    items: rows.slice(0, WIDGET_MAX_ITEMS),
  }
}

/** `lists` in display order; `currentListId` falls back to the first list. Null when there is no list at all. */
export function buildWidgetPayload(
  lists: ShoppingList[],
  currentListId: string | null | undefined,
  items: Item[],
  categories: Category[],
): WidgetPayload | null {
  if (!lists.length) return null
  const current = lists.find((l) => l.id === currentListId) ?? lists[0]
  return {
    v: 2,
    currentListId: current.id,
    lists: lists.map((l) => buildWidgetList(l, items, categories)),
  }
}
