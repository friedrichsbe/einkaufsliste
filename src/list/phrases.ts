/** Rotating lines for the empty list and the all-done state. */
export const EMPTY_LINES: Array<[string, string]> = [
  ['Der Korb ist leer', 'Tipp unten ein, was du brauchst – mehrere Zeilen auf einmal einfügen klappt auch.'],
  ['Hier ist noch Platz', 'Schreib einfach los: „2 Milch“, „500 g Hack“, „Bananen“ …'],
  ['Leerer Korb, freier Kopf', 'Sobald dir etwas einfällt: unten eintippen, fertig.'],
  ['Nichts zu holen – noch!', 'Unten kannst du Artikel hinzufügen oder aus „Oft gekauft“ wählen.'],
]

export const DONE_LINES: Array<[string, string]> = [
  ['Alles im Korb!', 'Fertig mit dem Einkauf? Abgehakte Artikel werden entfernt und für Vorschläge gemerkt.'],
  ['Geschafft!', 'Der Korb ist voll. Abschließen räumt die Liste auf.'],
  ['Korb voll, Liste leer', 'Gut gemacht. Abschließen, und die Liste ist bereit fürs nächste Mal.'],
]

export const pick = <T>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)]
