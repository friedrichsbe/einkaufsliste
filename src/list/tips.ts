/**
 * Rotating tips under the Korb (docs/ROADMAP.md, Etappe 5). A tip tied to a feature drops out once the user has tried
 * that feature (settings.usedFeatures, see markUsed); untried features are preferred, so the tips double as a tour.
 */

export type Feature =
  | 'swipe-check'
  | 'swipe-delete'
  | 'qty'
  | 'drag'
  | 'list-swipe'
  | 'voice'
  | 'template'
  | 'multiline'
  | 'share'
  | 'finish'
  | 'history'
  | 'wake'
  | 'pet'
  | 'scan'

export interface Tip {
  id: string
  text: string
  /** Hidden once this feature was used. */
  feature?: Feature
  /** Only in the Android app (widgets, shortcuts, share sheet). */
  nativeOnly?: boolean
}

export const TIPS: Tip[] = [
  { id: 'qty', text: 'Mengen gleich mit eintippen: „2 Milch“, „500 g Hack“, „3 Fl Wasser“.' },
  { id: 'swipe-check', text: 'Nach rechts wischen hakt einen Artikel ab.', feature: 'swipe-check' },
  {
    id: 'swipe-delete',
    text: 'Nach links wischen löscht einen Artikel – Rückgängig gibt’s trotzdem.',
    feature: 'swipe-delete',
  },
  { id: 'stepper', text: 'Tipp auf die Menge, dann zählst du mit + und – direkt in der Zeile.', feature: 'qty' },
  {
    id: 'drag',
    text: 'Artikel lange halten und in eine andere Kategorie ziehen. Korb merkt sich das.',
    feature: 'drag',
  },
  {
    id: 'list-swipe',
    text: 'Mehrere Listen? Seitlich über die Seite wischen wechselt zwischen ihnen.',
    feature: 'list-swipe',
  },
  { id: 'voice', text: 'Mikrofon antippen und sagen: „Milch, zwei Eier und Butter“ – drei Artikel.', feature: 'voice' },
  {
    id: 'template',
    text: 'Speichere eine Liste als Vorlage – dann ist der Wocheneinkauf ein Tipp.',
    feature: 'template',
  },
  {
    id: 'multiline',
    text: 'Einen Einkaufszettel mit mehreren Zeilen einfügen: jede Zeile wird ein Artikel.',
    feature: 'multiline',
  },
  { id: 'share', text: 'Über ⇪ oben schickst du die Liste per WhatsApp, SMS oder Mail.', feature: 'share' },
  { id: 'finish', text: '„Abschließen“ räumt Abgehaktes weg und legt den Einkauf im Verlauf ab.', feature: 'finish' },
  {
    id: 'history',
    text: 'Im Verlauf (Einstellungen) holst du einen alten Einkauf mit einem Tipp zurück.',
    feature: 'history',
  },
  { id: 'frequent', text: 'Tipp ins leere Eingabefeld: oben stehen deine oft gekauften Artikel.' },
  { id: 'order', text: 'Sortiere die Kategorien in den Einstellungen so, wie du durch deinen Laden läufst.' },
  { id: 'wake', text: 'Psst … tipp mich mal an.', feature: 'wake' },
  { id: 'pet', text: 'Ich mag es, gestreichelt zu werden. Einfach hin und her wischen.', feature: 'pet' },
  {
    id: 'widget',
    text: 'Leg dir das Korb-Widget auf den Startbildschirm – abhaken ohne die App zu öffnen.',
    nativeOnly: true,
  },
  {
    id: 'widget-settings',
    text: 'Lange aufs Widget drücken → Einstellungen: kompakter, größer, mit Mikrofon oder Scanner.',
    nativeOnly: true,
  },
  {
    id: 'widget-bar',
    text: 'Das Widget „Korb Eingabe“ wird breiter gezogen zur Leiste: tippen, sprechen oder scannen.',
    nativeOnly: true,
  },
  {
    id: 'shortcuts',
    text: 'Lange auf das Korb-Icon drücken: direkt hinzufügen oder eine Liste öffnen.',
    nativeOnly: true,
  },
  {
    id: 'share-in',
    text: 'Text in einer anderen App markieren, „Teilen“ → Korb: schon steht er auf der Liste.',
    nativeOnly: true,
  },
  {
    id: 'scan',
    text: 'Packung leer? Tipp auf den Strichcode-Knopf im Eingabefeld und scanne sie – beim zweiten Mal geht’s sofort.',
    feature: 'scan',
    nativeOnly: true,
  },
  { id: 'backup', text: 'Sicherung in den Einstellungen exportieren – dann ist beim Handywechsel nichts weg.' },
]

/** Weight of a tip whose feature is still untried, against 1 for a general tip. */
const UNTRIED_WEIGHT = 3

/** Tips that may show: right platform, feature not tried yet. */
export function eligibleTips(used: readonly string[], native: boolean): Tip[] {
  return TIPS.filter((t) => (native || !t.nativeOnly) && !(t.feature && used.includes(t.feature)))
}

/** A weighted random tip, never `currentId` again (unless it is the only one left). */
export function pickTip(
  used: readonly string[],
  native: boolean,
  currentId?: string,
  random: () => number = Math.random,
): Tip | undefined {
  const all = eligibleTips(used, native)
  const pool = all.length > 1 ? all.filter((t) => t.id !== currentId) : all
  const weights = pool.map((t) => (t.feature ? UNTRIED_WEIGHT : 1))
  let r = random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i]
    if (r < 0) return pool[i]
  }
  return pool[pool.length - 1]
}
