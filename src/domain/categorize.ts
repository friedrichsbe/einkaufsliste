import { CATALOG } from './catalog'
import { OTHER } from './categories'
import { normalizeName } from './parse'

export interface CatalogEntry {
  name: string
  key: string
  categoryId: string
}

/** Suggestible catalogue names (the first spelling of each entry). */
export const CATALOG_ENTRIES: CatalogEntry[] = []
/** Every spelling and its singular-ish variants → category. */
const INDEX = new Map<string, string>()
/** Every spelling and its variants → the catalogue entry (its suggested spelling). */
const ENTRY_INDEX = new Map<string, CatalogEntry>()

/** Crude German de-pluralisation, good enough for matching: Tomaten → tomate, Äpfel stays, Eier → eier. */
function variants(key: string): string[] {
  const out = [key]
  if (key.length > 4) {
    if (key.endsWith('en')) out.push(key.slice(0, -2), key.slice(0, -1))
    else if (key.endsWith('n') || key.endsWith('s') || key.endsWith('e')) out.push(key.slice(0, -1))
  }
  return out
}

for (const [categoryId, block] of Object.entries(CATALOG)) {
  for (const raw of block.split(',')) {
    const spellings = raw
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean)
    if (!spellings.length) continue
    const entry = { name: spellings[0], key: normalizeName(spellings[0]), categoryId }
    CATALOG_ENTRIES.push(entry)
    for (const s of spellings) {
      for (const v of variants(normalizeName(s))) {
        if (!INDEX.has(v)) INDEX.set(v, categoryId)
        if (!ENTRY_INDEX.has(v)) ENTRY_INDEX.set(v, entry)
      }
    }
  }
}

const SUFFIX_MIN = 3
const PREFIX_MIN = 4

function lookupWord(word: string): string | undefined {
  for (const v of variants(word)) {
    const hit = INDEX.get(v)
    if (hit) return hit
  }
  // Compound words: the longest known ending decides (Vollmilch → milch, Wildreis → reis, not eis).
  for (let i = 1; i <= word.length - SUFFIX_MIN; i++) {
    const tail = word.slice(i)
    for (const v of variants(tail)) {
      const hit = INDEX.get(v)
      if (hit) return hit
    }
  }
  // Then the longest known beginning (Hähnchenschenkel → hähnchen).
  for (let n = word.length - 1; n >= PREFIX_MIN; n--) {
    const hit = INDEX.get(word.slice(0, n))
    if (hit) return hit
  }
  return undefined
}

/** Best-guess category for a name from the built-in catalogue, OTHER if unknown. */
export function categorize(name: string): string {
  const key = normalizeName(name)
  if (!key) return OTHER
  const exact = INDEX.get(key)
  if (exact) return exact
  // Multi-word names: the noun is usually last ("Bio Vollmilch"), try words from the end.
  const words = key.split(' ').filter((w) => w.length >= 2)
  for (let i = words.length - 1; i >= 0; i--) {
    const hit = lookupWord(words[i])
    if (hit) return hit
  }
  return OTHER
}

/**
 * The catalogue article a product name boils down to, by the longest known ending of its words from the back:
 * "Frische Alpenmilch" → Milch, "Bio Bergkäse" → Käse. Undefined when nothing fits.
 */
export function catalogMatch(name: string): CatalogEntry | undefined {
  const words = normalizeName(name)
    .split(/[s-]+/)
    .filter((w) => w.length >= SUFFIX_MIN)
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i]
    for (let s = 0; s <= w.length - SUFFIX_MIN; s++) {
      for (const v of variants(w.slice(s))) {
        const hit = ENTRY_INDEX.get(v)
        if (hit) return hit
      }
    }
  }
  return undefined
}
