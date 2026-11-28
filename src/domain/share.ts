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

/** Emoji per built-in aisle for shared text; custom aisles get a neutral marker. */
const AISLE_EMOJI: Record<string, string> = {
  produce: '🥬',
  bakery: '🥖',
  dairy: '🧀',
  meat: '🥩',
  frozen: '🧊',
  staples: '🍝',
  breakfast: '☕',
  baking: '🧂',
  snacks: '🍫',
  drinks: '🥤',
  drugstore: '🧴',
  household: '🧽',
  other: '📦',
}

function line(i: Item, mark: string): string {
  const q = formatQty(i.qty, i.unit)
  return `${mark} ${q ? `${q} ` : ''}${i.name}${i.note ? ` (${i.note})` : ''}`
}

export interface ShareOptions {
  /** Also list what is already in the basket (marked ✓). */
  includeDone?: boolean
}

/**
 * Text version of a list for the share sheet (WhatsApp, SMS, mail, notes): aisles in walking order with an emoji
 * header, open items as "▫️", optionally the checked ones at the end as "✓". Pasting it back into Korb works too
 * (splitLines strips the markers, the headers become … well, articles, so share-to-Korb skips emoji headers).
 */
export function listToText(name: string, items: Item[], categories: Category[], opts: ShareOptions = {}): string {
  const groups = groupOpen(items, categories)
  const done = items.filter((i) => i.checkedAt !== null).sort((a, b) => a.checkedAt! - b.checkedAt!)
  const blocks = groups.map(({ category, items }) => {
    const head = `${AISLE_EMOJI[category.id] ?? '▪️'} ${category.name}`
    return `${head}\n${items.map((i) => line(i, '▫️')).join('\n')}`
  })
  if (opts.includeDone && done.length) blocks.push(`✅ Im Korb\n${done.map((i) => line(i, '✓')).join('\n')}`)
  if (!blocks.length) return `🛒 ${name}\n\n(leer)`
  return `🛒 ${name}\n\n${blocks.join('\n\n')}`
}

/** True for share-text decoration lines (title and aisle headers) that are not articles. */
export function isShareHeader(text: string): boolean {
  const t = text.trim()
  if (t.startsWith('🛒') || t.startsWith('✅') || t === '(leer)') return true
  return Object.values(AISLE_EMOJI).some((e) => t.startsWith(e)) || t.startsWith('▪️')
}
