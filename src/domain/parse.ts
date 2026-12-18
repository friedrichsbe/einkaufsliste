/** Lowercase, trimmed, single spaces. Umlauts stay (they distinguish words), ß stays. */
export function normalizeName(name: string): string {
  return name.trim().toLocaleLowerCase('de-DE').replace(/\s+/g, ' ')
}

export const UNITS = ['Stk', 'g', 'kg', 'ml', 'l', 'Pck', 'Dose', 'Fl', 'Bund', 'Glas', 'Becher', 'Netz'] as const

/** Spoken/written variants → canonical unit. "x"/"stück" mean a plain count (no unit). */
const UNIT_ALIASES: Record<string, string | null> = {
  x: null,
  '×': null,
  stk: null,
  'stk.': null,
  stück: null,
  st: null,
  'st.': null,
  g: 'g',
  gr: 'g',
  'gr.': 'g',
  gramm: 'g',
  kg: 'kg',
  kilo: 'kg',
  ml: 'ml',
  l: 'l',
  liter: 'l',
  ltr: 'l',
  pck: 'Pck',
  'pck.': 'Pck',
  pkg: 'Pck',
  packung: 'Pck',
  packungen: 'Pck',
  päckchen: 'Pck',
  dose: 'Dose',
  dosen: 'Dose',
  fl: 'Fl',
  'fl.': 'Fl',
  flasche: 'Fl',
  flaschen: 'Fl',
  bund: 'Bund',
  glas: 'Glas',
  gläser: 'Glas',
  becher: 'Becher',
  netz: 'Netz',
}

export interface ParsedEntry {
  name: string
  qty?: number
  unit?: string
  /** Text in brackets: "Deo (WF)" is the article Deo with the note WF (what it is for, not part of its name). */
  note?: string
}

const NUM = String.raw`(\d+(?:[.,]\d+)?|½|¼|¾)`

function toNumber(raw: string): number {
  if (raw === '½') return 0.5
  if (raw === '¼') return 0.25
  if (raw === '¾') return 0.75
  return Number(raw.replace(',', '.'))
}

function unitOf(raw: string | undefined): string | null | undefined {
  if (raw === undefined) return undefined
  const key = raw.toLocaleLowerCase('de-DE')
  return key in UNIT_ALIASES ? UNIT_ALIASES[key] : undefined
}

function build(name: string, qty: number, unitRaw: string | undefined): ParsedEntry | null {
  const unit = unitOf(unitRaw)
  if (unitRaw !== undefined && unit === undefined) return null // e.g. "2 Eier" must not read "Eier" as a unit
  const clean = name.trim()
  if (!clean || !Number.isFinite(qty) || qty <= 0) return null
  return unit ? { name: clean, qty, unit } : { name: clean, qty }
}

/**
 * Reads a quantity from free text: "2 Milch", "2x Milch", "2 x Milch", "Milch x2", "Milch 2x", "500g Hack",
 * "500 g Hack", "1,5 l Wasser", "3 Stk Äpfel", "Hack 500g". Anything else is just a name.
 */
export function parseEntry(input: string): ParsedEntry {
  const { text: bare, note } = splitNote(input)
  const entry = parseBare(bare)
  return note ? { ...entry, note } : entry
}

/**
 * Takes text in round brackets out of the name: "Deo (WF)" → Deo + note "WF". An unclosed bracket (still typing)
 * counts too. If nothing but brackets is typed, they stay part of the name.
 */
function splitNote(input: string): { text: string; note?: string } {
  const notes: string[] = []
  const text = input
    .replace(/\(([^)]*)(?:\)|$)/g, (_, inner: string) => {
      if (inner.trim()) notes.push(inner.trim())
      return ' '
    })
    .trim()
    .replace(/\s+/g, ' ')
  if (!text) return { text: input.trim().replace(/\s+/g, ' ') }
  return notes.length ? { text, note: notes.join(', ') } : { text }
}

function parseBare(input: string): ParsedEntry {
  const text = input.trim().replace(/\s+/g, ' ')
  const lead = new RegExp(String.raw`^${NUM}\s*([^\d\s]+\.?)?\s+(.+)$`, 'u').exec(text)
  if (lead) {
    const r = build(lead[3], toNumber(lead[1]), lead[2])
    if (r) return r
    // "2 Eier": the word after the number is part of the name
    const plain = build(`${lead[2] ?? ''} ${lead[3]}`, toNumber(lead[1]), undefined)
    if (plain && lead[2]) return plain
  }
  const leadX = new RegExp(String.raw`^${NUM}(x|×)(.+)$`, 'iu').exec(text) // "2xMilch"
  if (leadX) {
    const r = build(leadX[3], toNumber(leadX[1]), undefined)
    if (r) return r
  }
  const trailX = new RegExp(String.raw`^(.+?)\s+(?:x|×)\s?${NUM}$`, 'iu').exec(text) // "Milch x2"
  if (trailX) {
    const r = build(trailX[1], toNumber(trailX[2]), undefined)
    if (r) return r
  }
  const trail = new RegExp(String.raw`^(.+?)\s+${NUM}\s*([^\d\s]+\.?)?$`, 'u').exec(text) // "Milch 2x", "Hack 500g"
  if (trail) {
    const r = build(trail[1], toNumber(trail[2]), trail[3])
    if (r) return r
  }
  return { name: text }
}

/** Splits pasted text into entries: one per line, list markers ("-", "•", "*", "[ ]", "1.") removed. */
export function splitLines(input: string): string[] {
  return input
    .split(/\r?\n/)
    .map((l) =>
      l
        .replace(/^\s*(?:[-–•*·]|▫️?|▪️?|\[[ xX]?\]|☐|☑|✓|\d+[.)])\s*/u, '')
        .replace(/^\s*(?:\[[ xX]?\])\s*/u, '')
        .trim(),
    )
    .filter(Boolean)
}

const fmt = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 })

/** "2", "500 g", "1,5 l"; empty when there is no quantity. */
export function formatQty(qty?: number, unit?: string): string {
  if (qty === undefined) return unit ?? ''
  return unit ? `${fmt.format(qty)} ${unit}` : fmt.format(qty)
}

/** Sensible step per unit: 100 g / ml, ½ kg / l, otherwise one piece. */
export function qtyStep(unit?: string): number {
  if (unit === 'g' || unit === 'ml') return 100
  if (unit === 'kg' || unit === 'l') return 0.5
  return 1
}

/**
 * One step up or down. Up from "no quantity" means the second piece (1 is implied) or one step; down to zero or below
 * clears the quantity again.
 */
export function stepQty(qty: number | undefined, unit: string | undefined, dir: 1 | -1): number | undefined {
  const step = qtyStep(unit)
  if (qty === undefined) return dir > 0 ? (step === 1 ? 2 : step) : undefined
  const next = Math.round((qty + dir * step) * 100) / 100
  return next > 0 ? next : undefined
}
