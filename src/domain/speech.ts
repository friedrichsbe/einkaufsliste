/**
 * Turns a spoken sentence into list lines (ROADMAP Etappe 4 #21):
 *   "Milch, zwei Eier und ein Kilo Hack"  →  ["Milch", "2 Eier", "1 kg Hack"]
 * The result goes through the normal parser (parseEntry), so units and categories work as when typed.
 */

const NUMBER_WORDS: Record<string, string> = {
  ein: '1',
  eine: '1',
  einen: '1',
  einem: '1',
  einer: '1',
  eins: '1',
  zwei: '2',
  drei: '3',
  vier: '4',
  fünf: '5',
  sechs: '6',
  sieben: '7',
  acht: '8',
  neun: '9',
  zehn: '10',
  elf: '11',
  zwölf: '12',
  zwanzig: '20',
  dreißig: '30',
  fünfzig: '50',
  hundert: '100',
  halbe: '½',
  halben: '½',
  halbes: '½',
  halber: '½',
  anderthalb: '1,5',
  eineinhalb: '1,5',
}

/** Spoken units → what parseEntry understands. */
const UNIT_WORDS: Record<string, string> = {
  kilo: 'kg',
  kilogramm: 'kg',
  gramm: 'g',
  liter: 'l',
  milliliter: 'ml',
  packung: 'Pck',
  packungen: 'Pck',
  päckchen: 'Pck',
  flasche: 'Fl',
  flaschen: 'Fl',
  dose: 'Dose',
  dosen: 'Dose',
  glas: 'Glas',
  gläser: 'Glas',
  becher: 'Becher',
  bund: 'Bund',
  netz: 'Netz',
  stück: 'Stk',
}

/** Filler a dictation often starts with. */
const LEAD_IN =
  /^(?:(?:ich\s+)?(?:brauche|bräuchte|kaufen|kauf|hol|hole|besorgen|bitte|noch|und|auch|außerdem|dann)\s+)+/i

// Comma and dot separate, but not inside a number ("1,5 Liter").
const SEPARATORS = /\s*(?:(?<!\d)[,.]|[,.](?!\d)|;|\bund\b|\bsowie\b|\bplus\b|\bdazu\b|\bausserdem\b|\baußerdem\b)\s*/i

const isNumber = (w: string) => /^[\d½]+(?:[.,]\d+)?$/.test(w) || !!NUMBER_WORDS[w.toLocaleLowerCase('de-DE')]
const isUnit = (w: string) => !!UNIT_WORDS[w.toLocaleLowerCase('de-DE')]

/**
 * Speech engines rarely put commas: "3 Packungen Brot 5 Äpfel" arrives as one run. A number after an article name
 * starts the next article ("… Brot | 5 Äpfel"); a number at the very end stays ("Mehl Type 405").
 */
function splitAtNumbers(part: string): string[] {
  const words = part.trim().split(/\s+/).filter(Boolean)
  const out: string[][] = [[]]
  words.forEach((w, i) => {
    const prev = words[i - 1]
    const startsNew = i > 0 && i < words.length - 1 && isNumber(w) && !isNumber(prev) && !isUnit(prev)
    if (startsNew) out.push([])
    out[out.length - 1].push(w)
  })
  return out.map((ws) => ws.join(' '))
}

function normalizePart(part: string): string {
  let words = part.trim().replace(LEAD_IN, '').split(/\s+/).filter(Boolean)
  if (!words.length) return ''
  // Leading number word ("zwei Eier") → digit; then a unit word ("ein Kilo Hack") → unit symbol.
  const first = words[0].toLocaleLowerCase('de-DE')
  if (NUMBER_WORDS[first]) words = [NUMBER_WORDS[first], ...words.slice(1)]
  // "eine halbe Gurke" → "½ Gurke"
  if (words[0] === '1' && words[1] && NUMBER_WORDS[words[1].toLocaleLowerCase('de-DE')] === '½') {
    words = ['½', ...words.slice(2)]
  }
  if (/^[\d½,]+$/.test(words[0]) && words[1]) {
    const unit = UNIT_WORDS[words[1].toLocaleLowerCase('de-DE')]
    if (unit) words = [words[0], unit, ...words.slice(2)]
  }
  // "ein Liter Milch" may also come as "Liter Milch" after "ein" was eaten: leading unit alone → 1 unit.
  const lead = UNIT_WORDS[words[0].toLocaleLowerCase('de-DE')]
  if (lead && words.length > 1) words = ['1', lead, ...words.slice(1)]
  const text = words.join(' ')
  // Speech engines capitalise oddly; nouns start upper-case.
  return text.charAt(0).toLocaleUpperCase('de-DE') + text.slice(1)
}

export function speechToLines(transcript: string): string[] {
  return transcript
    .split(SEPARATORS)
    .flatMap(splitAtNumbers)
    .map(normalizePart)
    .filter((l) => l && !/^\d+[.,]?\d*$/.test(l))
}
