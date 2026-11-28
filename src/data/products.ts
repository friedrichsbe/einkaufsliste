import { CATALOG_ENTRIES } from '../domain/categorize'
import { normalizeName } from '../domain/parse'
import type { Item, Product } from '../domain/types'
import { db } from './db'

/** Updates the remembered article for an item: count, recency, category, spelling and last quantity. */
export async function rememberProduct(item: Item, opts: { count?: boolean } = {}) {
  const count = opts.count ?? true
  const prev = await db.products.get(item.nameKey)
  const next: Product = {
    nameKey: item.nameKey,
    name: item.name,
    categoryId: item.categoryId,
    useCount: (prev?.useCount ?? 0) + (count ? 1 : 0),
    lastUsedAt: count ? Date.now() : (prev?.lastUsedAt ?? Date.now()),
  }
  const qty = item.qty ?? prev?.qty
  const unit = item.qty !== undefined ? item.unit : prev?.unit
  if (qty !== undefined) next.qty = qty
  if (unit) next.unit = unit
  await db.products.put(next)
}

export async function deleteProduct(nameKey: string) {
  await db.products.delete(nameKey)
}

export async function resetProducts() {
  await db.products.clear()
}

export interface Suggestion {
  name: string
  key: string
  categoryId: string
  source: 'product' | 'catalog'
}

const DAY = 86_400_000

/** Frequency with a gentle recency decay: something bought weekly beats something bought 20 times last year. */
export function productScore(p: Product, now = Date.now()): number {
  const days = Math.max(0, (now - p.lastUsedAt) / DAY)
  return p.useCount / (1 + days / 30)
}

/** Ranks remembered articles first, then the catalogue. `exclude` = keys already open on the list. */
export function suggest(query: string, products: Product[], exclude: Set<string>, limit = 8): Suggestion[] {
  const q = normalizeName(query)
  if (!q) return []
  const now = Date.now()
  const seen = new Set<string>(exclude)
  const out: Suggestion[] = []
  const wordStart = (key: string) => key.startsWith(q) || key.includes(` ${q}`)

  const rank = (key: string) => (key.startsWith(q) ? 0 : wordStart(key) ? 1 : 2)
  const matches = products
    .filter((p) => p.nameKey.includes(q))
    .sort((a, b) => rank(a.nameKey) - rank(b.nameKey) || productScore(b, now) - productScore(a, now))
  for (const p of matches) {
    if (seen.has(p.nameKey)) continue
    seen.add(p.nameKey)
    out.push({ name: p.name, key: p.nameKey, categoryId: p.categoryId, source: 'product' })
  }

  const catalog = CATALOG_ENTRIES.filter((e) => e.key.includes(q)).sort(
    (a, b) => rank(a.key) - rank(b.key) || a.key.length - b.key.length,
  )
  for (const e of catalog) {
    if (seen.has(e.key)) continue
    seen.add(e.key)
    out.push({ name: e.name, key: e.key, categoryId: e.categoryId, source: 'catalog' })
  }
  return out.slice(0, limit)
}

const STARTERS = [
  'Milch',
  'Brot',
  'Eier',
  'Butter',
  'Bananen',
  'Äpfel',
  'Tomaten',
  'Käse',
  'Joghurt',
  'Nudeln',
  'Kaffee',
  'Toilettenpapier',
]

/** "Oft gekauft": top remembered articles not open on the list; catalogue staples until there is history. */
export function frequent(products: Product[], exclude: Set<string>, limit = 14): Suggestion[] {
  const now = Date.now()
  const out: Suggestion[] = products
    .filter((p) => !exclude.has(p.nameKey))
    .sort((a, b) => productScore(b, now) - productScore(a, now))
    .slice(0, limit)
    .map((p) => ({ name: p.name, key: p.nameKey, categoryId: p.categoryId, source: 'product' as const }))
  if (out.length >= 6) return out
  const have = new Set([...exclude, ...out.map((s) => s.key)])
  for (const name of STARTERS) {
    const e = CATALOG_ENTRIES.find((c) => c.name === name)
    if (!e || have.has(e.key)) continue
    out.push({ name: e.name, key: e.key, categoryId: e.categoryId, source: 'catalog' })
    if (out.length >= limit) break
  }
  return out
}
