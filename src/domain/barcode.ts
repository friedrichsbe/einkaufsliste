/**
 * Barcode → article name (docs/ROADMAP.md, Etappe 6). Product databases know "Weihenstephan Frische Alpenmilch 3,5 %
 * 1 l"; a shopping list wants "Milch". nameSuggestions() offers the short catalogue name first, then the product name
 * without brand and pack size, then the generic name.
 */
import { catalogMatch } from './categorize'

/** EAN-13, EAN-8, UPC-A (12) with a valid check digit; UPC-E (8) shares the EAN-8 length and is accepted as is. */
export function isValidBarcode(code: string): boolean {
  if (!/^\d{8}$|^\d{12,13}$/.test(code)) return false
  const digits = code.split('').map(Number)
  const check = digits.pop()!
  // Weights 3,1,3,1 … from the right, excluding the check digit.
  const sum = digits.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (sum % 10)) % 10 === check || code.length === 8
}

/** The fields we ask Open Food Facts (and its sister databases) for. */
export interface ProductInfo {
  product_name?: string
  product_name_de?: string
  generic_name?: string
  generic_name_de?: string
  brands?: string
  quantity?: string
}

const PACK_SIZE =
  /\b\d+(?:[.,]\d+)?\s*(?:x\s*\d+(?:[.,]\d+)?\s*)?(?:%|g|gr|kg|mg|ml|cl|dl|l|ltr|liter|stk|stück|st|er|pack|pck|tabs|wl)?\b\.?|%/gi

function capitalise(s: string): string {
  return s.charAt(0).toLocaleUpperCase('de-DE') + s.slice(1)
}

/** Drops brand words, pack sizes and percentages; tidies spaces and stray punctuation. */
export function cleanProductName(name: string, brands = ''): string {
  let s = ` ${name} `
  for (const brand of brands
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean)) {
    const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    s = s.replace(new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, 'gi'), ' ')
  }
  s = s.replace(PACK_SIZE, ' ')
  s = s
    .replace(/[,;:/()]+/g, ' ')
    .replace(/\s+-\s+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[-.]+|[-.]+$/g, '')
    .trim()
  return s ? capitalise(s) : ''
}

const words = (s: string) => s.split(/\s+/).filter(Boolean).length

/** Up to three distinct name proposals, best first. Empty when the database knows nothing useful. */
export function nameSuggestions(p: ProductInfo): string[] {
  const rawName = (p.product_name_de || p.product_name || '').trim()
  const rawGeneric = (p.generic_name_de || p.generic_name || '').trim()
  // A product named after its brand ("Nutella") keeps its name.
  const name = cleanProductName(rawName, p.brands) || cleanProductName(rawName)
  const generic = cleanProductName(rawGeneric, p.brands)

  const out: string[] = []
  const add = (s: string | undefined) => {
    if (s && !out.some((o) => o.toLocaleLowerCase('de-DE') === s.toLocaleLowerCase('de-DE'))) out.push(s)
  }
  add(catalogMatch(name)?.name ?? catalogMatch(generic)?.name)
  if (name && words(name) <= 5) add(name)
  if (generic && words(generic) <= 4) add(generic)
  if (!out.length) add(name || generic)
  return out.slice(0, 3)
}

/** "Weihenstephan · 1 l" under the suggestion, so the user sees what was scanned. */
export function productLabel(p: ProductInfo): string {
  const name = (p.product_name_de || p.product_name || '').trim()
  // "400 g e": the ℮ estimate mark adds nothing here.
  const qty = p.quantity?.replace(/\s+(?:e|℮)\s*$/i, '').trim()
  return [name, p.brands?.split(',')[0]?.trim(), qty]
    .filter((x, i, all) => x && (i === 0 || !all[0]?.toLocaleLowerCase('de-DE').includes(x.toLocaleLowerCase('de-DE'))))
    .join(' · ')
}
