import { formatQty } from './parse'
import type { Category, Item } from './types'

/** Groups open items by category in walking order. Within a category: in the order they were added. */
export function groupOpen(items: Item[], categories: Category[]): Array<{ category: Category; items: Item[] }> {
  const order = [...categories].sort((a, b) => a.position - b.position)
  const byCat = new Map<string, Item[]>()
  for (const i of items) {
    if (i.checkedAt !== null) continue
    const list = byCat.get(i.categoryId) ?? []
    list.push(i)
    byCat.set(i.categoryId, list)
  }
  const known = new Set(order.map((c) => c.id))
  const out = order
    .filter((c) => byCat.has(c.id))
    .map((category) => ({ category, items: byCat.get(category.id)!.sort((a, b) => a.createdAt - b.createdAt) }))
  // Items whose category vanished (e.g. an import) end up under "Sonstiges" or last.
  const orphans = items.filter((i) => i.checkedAt === null && !known.has(i.categoryId))
  if (orphans.length) {
    const other = out.find((g) => g.category.id === 'other')
    if (other) other.items.push(...orphans)
    else
      out.push({
        category: { id: 'other', name: 'Sonstiges', position: 999, builtin: true, color: '#9AA0A0' },
        items: orphans,
      })
  }
  return out
}

/** Plain-text version of a list for the share sheet (messengers, notes). Only open items. */
export function listToText(name: string, items: Item[], categories: Category[]): string {
  const groups = groupOpen(items, categories)
  if (!groups.length) return `${name}\n\n(leer)`
  const blocks = groups.map(({ category, items }) => {
    const lines = items.map((i) => {
      const q = formatQty(i.qty, i.unit)
      return `• ${q ? `${q} ` : ''}${i.name}${i.note ? ` (${i.note})` : ''}`
    })
    return `${category.name}\n${lines.join('\n')}`
  })
  return `${name}\n\n${blocks.join('\n\n')}`
}
