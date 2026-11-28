/**
 * Asks the open product databases for a barcode (docs/ROADMAP.md, Etappe 6): Open Food Facts first, then its sister
 * databases for drugstore and household goods. Only the barcode leaves the device; no account, no key.
 */
import type { ProductInfo } from '../domain/barcode'

const FIELDS = 'product_name,product_name_de,generic_name,generic_name_de,brands,quantity'
const FOOD = 'https://world.openfoodfacts.org'
const OTHERS = ['https://world.openbeautyfacts.org', 'https://world.openproductsfacts.org']
const TIMEOUT_MS = 8000

export type LookupResult = { kind: 'found'; product: ProductInfo } | { kind: 'unknown' } | { kind: 'offline' }

async function ask(base: string, code: string, signal: AbortSignal): Promise<ProductInfo | null> {
  const res = await fetch(`${base}/api/v2/product/${code}.json?fields=${FIELDS}&lc=de`, { signal })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const body = (await res.json()) as { status?: number; product?: ProductInfo }
  const p = body.status === 1 ? body.product : undefined
  return p && (p.product_name || p.product_name_de || p.generic_name || p.generic_name_de) ? p : null
}

export async function lookupBarcode(code: string): Promise<LookupResult> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const food = await ask(FOOD, code, ctrl.signal)
    if (food) return { kind: 'found', product: food }
    const others = await Promise.allSettled(OTHERS.map((b) => ask(b, code, ctrl.signal)))
    const hit = others.find((r) => r.status === 'fulfilled' && r.value)
    return hit && hit.status === 'fulfilled' && hit.value ? { kind: 'found', product: hit.value } : { kind: 'unknown' }
  } catch {
    return { kind: 'offline' }
  } finally {
    clearTimeout(timer)
  }
}
