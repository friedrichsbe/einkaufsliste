# Korb – Design Spec v0.1

## 1. Leitidee

**Ein Zettel, der mitdenkt.** Ruhig wie Papier, mit einer frischen grünen Akzentfarbe. Die Liste steht im Mittelpunkt, alles andere tritt zurück. Die App wird im Laden mit einer Hand benutzt, oft im Gehen. Deshalb gilt: große Ziele, klare Gruppen, wichtige Bedienelemente im Daumenbereich.

Prinzipien:
1. **Eine Hand.** Eingabe und Hauptaktionen unten, Lesen oben.
2. **Scannen statt lesen.** Kategorien mit Farbpunkt, Menge als Pill rechts, Abgehaktes verschwindet aus dem Weg.
3. **Keine Rückfragen.** Alles lässt sich rückgängig machen.
4. **Schnell vor schön.** Animationen ≤ 250 ms, nichts wartet auf eine Animation.

## 2. Farben

Nur semantische Tokens, Komponenten nutzen nie Rohfarben.

| Token | Hell | Dunkel | Verwendung |
| --- | --- | --- | --- |
| `--bg` | `#F4F0E6` | `#11120E` | Seitenhintergrund (warmes Papier / fast schwarz) |
| `--surface` | `#FFFDF8` | `#1A1B16` | Karten, Sheets, Eingabeleiste |
| `--surface-2` | `#EFE9DC` | `#23251E` | Felder, Chips, gedrückt |
| `--border` | `rgba(28,30,28,.09)` | `rgba(255,255,255,.08)` | Haarlinien |
| `--text` | `#1B1D1B` | `#E8ECE9` | Primärtext |
| `--muted` | `#676D68` | `#8D958F` | Sekundärtext, Kategorien |
| `--faint` | `#A3A8A4` | `#59605B` | Abgehakt, Platzhalter |
| `--accent` | `#237A4B` | `#4CC38A` | Buttons, Checkbox, Fortschritt |
| `--on-accent` | `#FFFFFF` | `#04271A` | Text auf Akzent |
| `--accent-subtle` | Akzent 10 % | Akzent 14 % | Hervorhebung, aktive Chips |
| `--danger` | `#B4261C` | `#F08A80` | Löschen |

Kontrast: Text auf `--bg` ≥ 12:1, `--muted` ≥ 4.6:1, `--on-accent` auf `--accent` ≥ 5:1 in beiden Themes.

**Kategoriefarben** (Punkt 8 px vor der Überschrift und in Vorschlägen, nie als Fläche):

| Kategorie | Farbe | | Kategorie | Farbe |
| --- | --- | --- | --- | --- |
| Obst & Gemüse | `#3FA34D` | | Gewürze & Backen | `#D9822B` |
| Brot & Backwaren | `#C08A3E` | | Süßes & Snacks | `#D6578A` |
| Kühlregal | `#3D8BD9` | | Getränke | `#5B6CD6` |
| Fleisch & Fisch | `#D0503F` | | Drogerie | `#9B5CC9` |
| Tiefkühl | `#36AEC2` | | Haushalt | `#6F7F8C` |
| Grundnahrung | `#9A7B52` | | Sonstiges | `#9AA0A0` |
| Frühstück | `#D4AF2A` | | | |

## 3. Typografie

Inter Variable (lokal gebündelt). Tabellarische Ziffern für Mengen und Zähler.

| Stil | Größe / Gewicht | Verwendung |
| --- | --- | --- |
| Title | 22 / 650 | Listenname oben |
| Item | 17 / 450 | Artikelname (groß, im Gehen lesbar) |
| Body | 15 / 400 | Sheets, Einstellungen |
| Section | 12 / 600, Großbuchstaben, +0.06em | Kategorieüberschriften |
| Meta | 13 / 500 | Mengen-Pill, Notiz, Zähler |

## 4. Raster und Maße

- Abstände: 4 · 8 · 12 · 16 · 20 · 24 · 32
- Radien: 8 (Pill, Chip), 14 (Felder, Karten), 22 (Sheets oben)
- Touch-Ziel ≥ 44 px, Artikelzeile ≥ 52 px
- Seitenrand 16 px, maximale Inhaltsbreite 640 px (Tablet und Desktop zentriert)
- Safe-Area-Insets oben und unten (Android edge-to-edge)

## 5. Screens

### 5.1 Liste (Startbildschirm)

```
┌──────────────────────────────────┐
│ Wocheneinkauf ▾        ⇪   ⚙     │  Kopf: Titel öffnet Listen-Sheet; Teilen; Einstellungen
│ ▓▓▓▓▓▓▓▓░░░░░░░░  5 von 12        │  Fortschritt (nur wenn ≥1 Artikel)
│                                  │
│ ● OBST & GEMÜSE              3   │  Kategorie mit Farbpunkt und Anzahl
│ ○  Bananen                   ✎   │
│ ○  Äpfel              [ 6 ]  ✎   │  Menge als Pill
│ ○  Zitronen                  ✎   │
│      Bio                         │  Notiz klein darunter
│ ● KÜHLREGAL                  2   │
│ ○  Milch              [ 2 ]  ✎   │
│ ...                              │
│ ─ IM KORB · 5        Abschließen │  einklappbar
│ ●  ̶B̶u̶t̶t̶e̶r̶                       │
├──────────────────────────────────┤
│ ┌──────────────────────────┐ (+) │  Eingabeleiste, fest unten
│ │ Artikel hinzufügen …     │     │
│ └──────────────────────────┘     │
└──────────────────────────────────┘
```

- **Zeile antippen = abhaken.** Der Kreis füllt sich (150 ms), der Text wird durchgestrichen, nach 350 ms rutscht die Zeile in „Im Korb". Erneutes Tippen in dieser Zeit macht es rückgängig.
- **Stift / langes Drücken = bearbeiten** (Sheet 5.3).
- „Im Korb" zeigt abgehakte Artikel, die zuletzt abgehakten oben. Antippen holt sie zurück.
- Sind alle Artikel abgehakt, erscheint über „Im Korb" ein Feld: „Alles im Korb" mit dem Button **Einkauf abschließen**.
- **Leer:** zentriert „Die Liste ist leer", darunter „Tippe unten, was du brauchst. Du kannst auch mehrere Zeilen auf einmal einfügen."

### 5.2 Eingabe und Vorschläge

Bei Fokus schiebt sich über der Eingabeleiste ein Vorschlagsfeld hoch (max. 45 % der Höhe, scrollbar):

- **Feld leer:** Überschrift „Oft gekauft", darunter Chips (Farbpunkt + Name), die meistgekauften Artikel, die gerade nicht offen sind. Chip antippen fügt hinzu, das Feld bleibt offen.
- **Beim Tippen:** Zeilen mit Farbpunkt, Name (Treffer fett) und Kategorie. Erste Zeile ist das Getippte, solange es nicht genau einem Vorschlag entspricht („„Hafermilch" hinzufügen · Kühlregal"), mit der erkannten Kategorie.
- Enter / (+) fügt hinzu und leert das Feld. Fokus bleibt.
- Eine erkannte Menge wird live als Pill im Feld angezeigt („2 ×").
- Zurück-Taste oder Tippen außerhalb schließt das Feld.

### 5.3 Artikel bearbeiten (Bottom-Sheet)

```
┌──────────────────────────────────┐
│            ───                    │
│ Name   [ Milch                  ] │
│ Menge  [ – ]  2  [ + ]  [Einheit▾]│  Einheiten: –, Stk, g, kg, ml, l, Pck, Dose, Fl, Bund
│ Kategorie                          │
│ (● Obst) (● Brot) (●Kühlregal)…    │  Chip-Raster, aktive Kategorie gefüllt
│ Notiz  [ laktosefrei            ] │
│                                    │
│ [ Löschen ]            [ Fertig ]  │
└──────────────────────────────────┘
```

Änderungen werden sofort gespeichert. Eine geänderte Kategorie wird für den Artikel gelernt.

### 5.4 Listen-Sheet

Tippen auf den Titel öffnet die Listen: Name, Anzahl offener Artikel, Häkchen bei der aktiven Liste. Pro Liste ein Stift für Umbenennen und Löschen. Unten „+ Neue Liste".

### 5.5 Einstellungen

Eigene Seite mit Zurück-Pfeil, gruppierte Karten:
- **Darstellung:** Segment System / Hell / Dunkel
- **Kategorien:** Reihenfolge mit ↑ ↓, antippen zum Umbenennen, „+ Kategorie"
- **Gelernte Artikel:** Anzahl, öffnet Liste mit Suchfeld, einzeln löschen, alle zurücksetzen
- **Daten:** Backup exportieren · Backup importieren
- **Über:** Version, „Lokal gespeichert, ohne Konto"

## 6. Komponenten

| Komponente | Spezifikation |
| --- | --- |
| Checkbox | Kreis 24 px, Rand 2 px `--border-strong`; abgehakt: Füllung `--accent`, Häkchen `--on-accent`, Scale-Pop 0.85 → 1 |
| Mengen-Pill | Höhe 24, Padding 0 8, `--surface-2`, Meta-Stil, tabellarische Ziffern |
| Button primär | Höhe 44, Radius 12, `--accent` / `--on-accent`, 600 |
| Button ghost | transparent, Text `--text`, gedrückt `--surface-2` |
| Sheet | `--surface`, Radius oben 22, Griff 36×4, Hintergrund `--backdrop`, slide-up 220 ms |
| Toast | unten über der Eingabeleiste, `--text` als Fläche, `--bg` als Text, Aktion „Rückgängig" in Akzent, 5 s |
| Eingabeleiste | `--surface` mit oberer Haarlinie, Feld 48 px Radius 14 `--surface-2`, runder Add-Button 48 px Akzent |

## 7. Bewegung

- Ease `cubic-bezier(.2,.7,.2,1)`, kurz 150 ms, normal 220 ms
- Abhaken: Checkbox-Pop 150 ms → 350 ms Pause → Zeile verschwindet (Höhe/Opacity 200 ms)
- Duplikat: Zeile blinkt `--accent-subtle` 600 ms
- `prefers-reduced-motion`: keine Bewegung, nur Farbwechsel

## 8. App-Icon

Ein abgerundetes Quadrat in `#237A4B`. Darauf ein weißer, stilisierter Korb aus drei Strichen. Darüber ein runder Haken, als wäre er gerade abgehakt worden. Monochrom-Variante für Android-Themed-Icons. Wird per Skript aus einer SVG erzeugt (`npm run icons`).

## 9. Sprache und Ton

Deutsch, Du-Form, kurz. Verben auf Buttons („Abschließen", „Hinzufügen"). Keine Ausrufezeichen außer bei „Alles im Korb".

## 10. v0.2 – Optik & Gefühl

- **Farbwelt:** cremiges Papier statt Grau, warme Haarlinien und Schatten; das Grün bleibt. Kategorien liegen in weichen Karten (Radius 20), die Anzahl als getönte Pill in der Kategoriefarbe, die Checkbox-Kontur in der Kategoriefarbe.
- **Korb-Charakter** (`src/ui/Buddy.tsx`): schläft oder wartet bei leerer Liste, hüpft voller Lebensmittel bei „Alles im Korb“. Farben über `--basket*`, `--leaf`, `--cheek`, `--ink`.
- **Abhaken:** Häkchen zeichnet sich (240 ms), Checkbox federt (Spring), 8 Partikel in Kategoriefarbe, der Strich zieht sich über den Text, nach 420 ms klappt die Zeile zu (260 ms), dann wird gespeichert.
- **Hinzufügen / Rückgängig:** Zeilen wachsen auf und ploppen (Spring), kurzes Leuchten. **Löschen / Abschließen:** Zeile schiebt sich nach links raus und klappt zu.
- **Feier:** letzter offener Artikel → Konfetti (42 Teile), Korb springt, Fanfare und Haptik-Muster.
- **Feedback** (`src/app/feedback.ts`): Haptik nach Ereignis abgestuft, Töne per Web Audio synthetisiert (standardmäßig aus). Einstellungen „Weniger Animationen“, „Haptik“, „Töne“.

## 11. v0.3 – Gesten

| Geste | Wirkung | Rückmeldung |
| --- | --- | --- |
| Zeile antippen | abhaken / zurückholen | wie §10 |
| Nach rechts wischen | abhaken („Erledigt“) bzw. im Korb „Zurück“ | grüne Fläche wächst mit, ab ~35 % (max. 120 px) satt + Haptik-Raste; Gummiband danach |
| Nach links wischen | löschen, mit Rückgängig | rote Fläche, Zeile fliegt raus und klappt zu |
| Kurz wischen | nichts | Zeile federt zurück |
| Mengen-Pill antippen | − Menge + direkt in der Zeile | Schritt je Einheit (1, 100 g, ½ l); schließt nach 2,5 s ohne Tipp |
| Lange drücken + ziehen | Artikel in eine andere Kategorie (wird gelernt) | Geist folgt dem Finger, Zielkarte bekommt Kategorie-Rahmen, Leiste unten mit allen Kategorien, Auto-Scroll am Rand |
| Lange drücken, loslassen | Bearbeiten-Sheet | Haptik-Raste |
| Seite seitlich wischen | vorige / nächste Liste | Punkte unter dem Titel, Inhalt gleitet herein |

Leert sich eine Kategorie, klappt die ganze Karte weich zu (`.group-wrap`, CSS `:has`).

## 12. v0.4 – Widgets, Teilen

- **Listen-Widget** (3×3, skalierbar): Karte in `--surface` mit Radius 24, Kopf mit Listenname und „n offen“, runder „+“-Button in Akzentfarbe. Darunter scrollbar die offenen Artikel in Gang-Reihenfolge, über jedem Gang dessen Name in der Gangfarbe, der Kreis zum Abhaken ebenfalls in der Gangfarbe, Menge als Pill. Leer: „Alles im Korb!“ bzw. „Die Liste ist leer“. Hell/Dunkel über `values-night`.
- **Schnell-Widget** (1×1): Quadrat in Akzentfarbe mit weißem „+“.
- **Liste teilen:** Sheet mit „Nur offene / Mit Erledigtem“ und Vorschau. Format: `🛒 Name`, Gang-Überschriften mit Emoji, Artikel mit `▫️`, Erledigtes unter `✅ Im Korb` mit `✓`. Wird so ein Text wieder eingefügt, ergibt er dieselben Artikel.
- **Teilen an Korb:** Sheet mit jeder erkannten Zeile (Kategorie-Farbe, Menge, Gang), antippbar zum Ab- und Anwählen. Plauder-Zeilen (enden auf `:`, `?`, `!`) sind vorab abgewählt. Wahl der Ziel-Liste, wenn es mehrere gibt.

## 13. v0.5 – Vorlagen, Spracheingabe, Verlauf

- **Spracheingabe:** Mikrofon im Eingabefeld (nur bei leerem Feld und wenn das Gerät Spracheingabe kann). Android öffnet den System-Sprachdialog (Google, de-DE, ohne Mikrofon-Berechtigung der App); im Browser die Web Speech API, der Knopf pulsiert grün, solange zugehört wird. „Milch, zwei Eier und ein Kilo Kartoffeln“ wird über `speechToLines` (`src/domain/speech.ts`) zu „Milch“, „2 Eier“, „1 kg Kartoffeln“; Zahlwörter, Einheiten und Füllwörter („ich brauche noch …“) werden umgesetzt. Hinweis-Toast mit dem Erkannten und Rückgängig.
- **Vorlagen:** In der Listenauswahl „… als Vorlage speichern“ (alle Artikel der Liste ohne Haken, Duplikate einmal). In der Eingabeleiste stehen Vorlagen als grüne Chips über „Oft gekauft“; ein Tipp fügt alles ein (gleiche Regeln wie Tippen, Rückgängig entfernt nur Neues). Verwaltung unter Einstellungen → Vorlagen: umbenennen, einzelne Artikel entfernen, löschen, „Auf die Liste“.
- **Einkaufsverlauf:** „Einkauf abschließen“ legt einen Eintrag an (Liste, Zeit, Artikel mit Menge); Rückgängig nimmt ihn wieder raus. Seite nach Tagen gruppiert („Heute“, „Gestern“, Datum), Karte aufklappen für die Artikel, „Wiederholen“ setzt sie auf die aktuelle Liste. Die letzten 100 Einkäufe bleiben.

## 14. v0.6 – Korb lebt

- **Tipps:** Unter dem Korb (leere Liste und Listenende) steht ein Tipp mit kleinem grünen „TIPP“-Label. Antippen zeigt den nächsten. Tipps zu Funktionen, die noch nie benutzt wurden, kommen dreimal so oft; benutzte verschwinden (`settings.usedFeatures`, `markUsed`). Pool in `src/list/tips.ts`, Android-Tipps nur in der App. Einstellung „Tipps anzeigen“ (aus: der feste Untertitel wie bisher).
- **Anfassen** (`src/ui/LiveBuddy.tsx`): Tippen weckt den schlafenden Korb – große Augen, „!“, Sprung – danach ist er wach. Wach: Tippen = kleiner Hüpfer. Hin- und herwischen = streicheln: Augen zu, rote Bäckchen, Herzchen, wiegt sich, Schnurr-Haptik. Über dem Korb wechselt seitliches Wischen nicht die Liste; senkrecht scrollt die Seite weiter. Wache Augen blinzeln alle paar Sekunden.
- **Listenende:** Solange etwas offen ist, sitzt ein kleiner Korb (112 px) unter der Liste und füllt sich mit dem Abgehakten: sechs Teile (Apfel, Milch, Möhre, Zitrone, Baguette, Flasche) erscheinen nach Anteil, jedes ploppt hinein, und jeder Haken lässt ihn kurz einfedern. Bei 100 % übernimmt die bekannte Feier mit vollem Korb.
- **Zuhören:** Beim Mikrofon klappt über der Eingabeleiste ein Feld auf: links der Korb mit schief gelegtem Kopf und Schallbögen, die der Lautstärke folgen (im Browser ohne Pegel: sanftes Pulsieren), rechts eine Sprechblase mit dem Text, der gerade erkannt wird, darunter „Abbrechen“ und „Fertig“. Erneutes Tippen aufs Mikrofon = „Fertig“.
- Alles Bewegte entfällt bei „Weniger Animationen“; die Zustände (Gesicht, Füllstand) bleiben.

## 15. v0.7 – Barcode

- **Knopf:** Strichcode-Symbol im leeren Eingabefeld, links vom Mikrofon (nur wenn das Gerät scannen kann: Android-App immer, Browser mit `BarcodeDetector` und Kamera, also Chrome auf Android).
- **Scannen:** Android öffnet den Google-Scanner. Im Browser zeigt das Sheet „Barcode scannen“ die Kamera mit weißem Rahmen und wandernder grüner Linie; „Code eintippen“ (oder fehlende Kamera) führt zu einem Ziffernfeld.
- **Bekannter Code:** Hat der Nutzer den Code schon einmal benannt, landet der Artikel sofort auf der Liste – Toast „Gescannt: Milch“ mit Rückgängig, kein Sheet.
- **Neuer Code:** „Suche Produkt …“ mit Spinner, dann oben klein Code und „Produktname · Marke · Menge“ aus Open Food Facts (danach Open Beauty/Products Facts). Darunter „Auf die Liste als“ mit vorausgefülltem Namen und der erkannten Kategorie rechts im Feld, darunter bis zu drei Vorschlags-Chips: Katalogname („Milch“), Produktname ohne Marke und Packungsgröße, Gattungsname. Der Name ist frei änderbar, auch mit Menge („2 Milch“). „Hinzufügen“ merkt sich Code → Name (Tabelle `barcodes`, im Backup enthalten).
- **Unbekannt/offline:** Hinweis „Wie heißt das? Korb merkt es sich“ und leeres Namensfeld. Ins Netz geht nur der Barcode.

## 16. v0.8 – Widgets nach Wunsch

- **Einstellen statt Varianten:** Beide Widgets haben eine Einstellungsseite (Android 12+: lange drücken → „Einstellungen“; ältere Android-Versionen fragen beim Platzieren). Beim Platzieren kommt keine Abfrage; ohne Einstellungen sieht alles aus wie in v0.7.
- **Einstellungsseite:** Oben mittig die Live-Vorschau mit den echten Artikeln auf dem eigenen Hintergrundbild (Eingabe-Leiste: alle drei Formen), unten ein Bottom-Sheet in `--surface` mit Segment-Schaltern und Chips in Korb-Grün. Jede Änderung gilt sofort, auch für das Widget auf dem Homescreen. „Fertig“ schließt.
- **Größe** (ein Paket, damit es immer stimmig bleibt):

| | Kompakt | Normal | Groß |
| --- | --- | --- | --- |
| Zeilenhöhe | 32 dp | 42 dp | 50 dp |
| Artikel | 14 sp | 16 sp | 18 sp |
| Abhak-Kreis | 17 dp | 22 dp | 24 dp |
| Kopfzeile | einzeilig „Liste · 6“, 15 sp | Titel 17 sp + „n offen“ | Titel 19 sp + „n offen“ |
| Buttons | 32 dp | 40 dp | 44 dp |

- **Kategorien:** Überschriften (wie bisher) · Nur Farbe (keine Überschriften, Kreis in Gangfarbe, Reihenfolge bleibt) · Aus (neutrale Kreise).
- **Schnellzugriff:** Tippen (+), Sprechen (Mikrofon), Scannen (Strichcode), beliebig kombinierbar, auch keiner. „+“ ist gefüllt in Akzentfarbe, die anderen tonal (Pill-Farbe, grünes Symbol). Reihenfolge Sprechen, Scannen, +; der gefüllte Button sitzt außen.
- **Liste:** „Aktuelle Liste“ (folgt der App) oder eine feste Liste. Gibt es die feste Liste nicht mehr, zeigt das Widget die aktuelle.
- **Hintergrund:** Deckend oder Durchscheinend (Karte mit ca. 58 % Deckkraft, in Dunkel 65 %; Text unverändert).
- **Leerer Zustand:** Korb über dem Text, statisch (das Widget zeichnet nur bei Änderungen neu, kostet also keinen Akku). Leere Liste: schlafender Korb, „Die Liste ist leer“. Alles abgehakt: strahlender, voller Korb, „Alles im Korb!“. Noch keine Daten: wacher Korb. Der Korb schrumpft, wenn das Widget niedrig ist.
- **Eingabe-Leiste** (ersetzt „Korb +“, horizontal skalierbar, neu platziert 3×1): Die Form hat eine feste Höhe und sitzt mittig in der Zelle, damit hohe Zellen nichts strecken. 1×1 (unter 130 dp) = Quadrat 60 dp in Akzentfarbe mit der ersten gewählten Aktion; 2×1 = Pill 60 dp hoch mit den gewählten Aktionen als runde Buttons; ab 220 dp = Pill mit Korb-Symbol und „Was fehlt?“ (antippen = Tippen, Hinweisfarbe kräftiger als „muted“, damit sie auch durchscheinend lesbar bleibt), rechts Sprechen und Scannen. Buttons 44 dp mit 8 dp Abstand zu allen Seiten. Einstellungen: Schnellzugriff, Liste (wohin hinzugefügt wird), Hintergrund. Ein schon platziertes „Korb +“ bleibt ein grünes „+“.
- **Sprechen/Scannen aus dem Widget:** Die App öffnet sich auf der Liste und startet sofort die Sprach-Blase mit dem Korb bzw. den Google-Scanner.

## 16. Abschluss-Moment

„Einkauf abschließen“ zeigt ein kurzes Vollbild (ca. 2,6 s, antippen überspringt): der volle Korb hüpft herein („Schön eingekauft!“, Anzahl im Verlauf, Konfetti), die Lebensmittel springen nacheinander heraus, dann blendet es weich in die leere Liste über. Rückgängig-Toast wie bisher. Bei „Weniger Animationen“ entfällt die Szene.

## 17. Gemerkte Barcodes verwalten

Einstellungen → Gemerkt → „Gemerkte Barcodes“ (mit Anzahl): Liste aller gescannten Codes, neueste zuerst, mit Name und Ziffern. Stift = Name direkt ändern, X = vergessen (mit Rückgängig). Der nächste Scan eines vergessenen Codes fragt wieder nach dem Namen.
