# Korb – Roadmap v0.2+

Stand: 28.11.2026. Ausgewählt aus der Vorschlagsliste (Nummern in Klammern). Jede Etappe endet mit Tests, einem Commit und auf Wunsch einem Release-Tag.

## Etappe 1 – Optik & Gefühl (v0.2.0) ✓

Reiner Web-Code, kein neuer nativer Code.

| # | Inhalt |
| --- | --- |
| 6 | Wärmere Farbwelt: cremiges Papier, weichere Flächen und Schatten, Kategorien als weiche Karten. Das Grün bleibt. |
| 7 | Korb-Charakter als Illustration: leere Liste (wartet), alles erledigt (fröhlich, voll). Wechselnde Sprüche. |
| 10 | Abhaken: Häkchen zeichnet sich, Checkbox federt, Partikel in Kategoriefarbe, Zeile klappt weich zu. |
| 11 | Hinzufügen: neuer Artikel ploppt in seine Kategorie, Liste scrollt hin, kurzes Leuchten. |
| 12 | Löschen: Zeile schiebt sich raus und klappt zu; Rückgängig bringt sie animiert zurück. |
| 13 | Fertig-Feier beim letzten Artikel: Korb hüpft, Konfetti, eigenes Haptik-Muster. |
| 14 | Abgestufte Haptik (Abhaken, Hinzufügen, Löschen, Abschließen). |
| 15 | Dezente, synthetisierte Töne (Web Audio, keine Dateien), standardmäßig aus. |
| – | Einstellungen „Weniger Animationen“, „Haptik“, „Töne“. |

## Etappe 2 – Gesten (v0.3.0) ✓

| # | Inhalt |
| --- | --- |
| 16 | Wischen: rechts = abhaken, links = löschen; Fläche und Icon wachsen mit, Haptik an der Schwelle. |
| 17 | Tipp auf die Mengen-Pill: +/– direkt in der Zeile. |
| 18 | Horizontal wischen wechselt die Liste, Punkte unter dem Titel. |
| 19 | Lange halten und ziehen: Artikel in eine andere Kategorie verschieben (wird gelernt). |

## Etappe 3 – Android-Integration (v0.4.0) ✓

Nativer Code (Kotlin) in `android/`, Brücke über ein eigenes Capacitor-Plugin wie beim Gym-Tracker.

| # | Inhalt |
| --- | --- |
| 1 | Listen-Widget: offene Artikel nach Kategorie, Abhaken im Widget, Tippen öffnet die App. |
| 2 | Schnell-Hinzufügen-Widget: „+“ öffnet die App mit Tastatur. |
| 3 | App-Shortcuts am Icon: „Artikel hinzufügen“ und die Listen. |
| 4 | Teilen an Korb: Text aus anderen Apps wird zu Artikeln. |
| – | Liste teilen (WhatsApp, SMS, Mail) gibt es schon über ⇪. Ausbau: Auswahl „nur offene“ / „alle“ und eine hübschere Textform. |

## Etappe 4 – Funktionen (v0.5.0) ✓

| # | Inhalt |
| --- | --- |
| 20 | Vorlagen: Liste als Vorlage speichern, mit einem Tipp einfügen. |
| 21 | Spracheingabe: „Milch, zwei Eier und Butter“ → drei Artikel. Android-Spracherkennung über ein Plugin, kostenlos, kein eigener Server. |
| 22 | Einkaufsverlauf: abgeschlossene Einkäufe mit Datum, alten Einkauf wiederholen. |

## Zurückgestellt

Bildschirm anlassen (5), Kategorie-Icons (8), Artikel-Emoji (9), Reihenfolge pro Laden (23), gemeinsame Listen mit Sync (24).
