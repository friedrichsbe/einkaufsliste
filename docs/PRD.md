# Korb – Einkaufsliste · PRD v0.1

Stand: 28.11.2026 · Status: MVP in Umsetzung

## 1. Problem

Einkäufe landen heute als einzelne Aufgaben in einer allgemeinen To-do-App. Das ist umständlich:

- Jeder Artikel ist eine eigene Aufgabe mit Datum, Projekt und Erinnerung. Für „Milch" ist das zu viel.
- Im Laden ist die Liste nicht nach Gängen sortiert, man läuft hin und her.
- Dieselben Artikel tippt man jede Woche neu ein.
- Abgehakte Aufgaben sammeln sich im Verlauf der To-do-App.

## 2. Ziel

Eine schnelle, ruhige App, die nur eins kann: Einkaufslisten. Sie funktioniert offline, braucht kein Konto und öffnet direkt die aktuelle Liste.

**Erfolg heißt:**

| Kennzahl | Ziel |
| --- | --- |
| Artikel hinzufügen (App offen → Artikel steht drin) | < 3 s, eine Hand |
| Artikel, die ohne manuelle Kategorie richtig einsortiert werden | ≥ 80 % der üblichen Lebensmittel |
| Wiederkehrender Artikel | 1–2 Buchstaben + Tippen auf den Vorschlag |
| Kaltstart Android bis zur bedienbaren Liste | < 1 s auf einem Mittelklasse-Gerät |

## 3. Nutzer

Primär: der Entwickler selbst (Android, deutsch). Einkaufen allein oder für einen Haushalt, mehrere Läden (Supermarkt, Drogerie, Baumarkt).

## 4. Umfang

### 4.1 MVP (v0.1)

**Listen**
- Mehrere Listen (z. B. „Wocheneinkauf", „Drogerie", „Baumarkt"). Beim ersten Start gibt es „Einkaufsliste".
- Die App öffnet immer die zuletzt genutzte Liste.
- Listen anlegen, umbenennen, löschen (mit Rückgängig).

**Artikel hinzufügen**
- Eingabeleiste unten (Daumenbereich). Nach dem Hinzufügen bleibt der Fokus im Feld, so kann man viele Artikel hintereinander tippen.
- Mengen werden aus dem Text gelesen: `2 Milch`, `2x Milch`, `Milch x2`, `500g Hack`, `1,5 l Wasser`, `3 Stk Äpfel`.
- Vorschläge beim Tippen: zuerst gelernte Artikel (nach Häufigkeit und Aktualität), dann der eingebaute Katalog.
- Leeres Feld fokussiert: „Oft gekauft"-Chips mit Artikeln, die gerade nicht auf der Liste stehen.
- Mehrere Zeilen einfügen (z. B. aus der alten To-do-App) legt mehrere Artikel an. Aufzählungszeichen (`-`, `•`, `*`, `[ ]`) werden entfernt.
- Doppelte Artikel: Steht der Artikel offen auf der Liste, werden gleiche Einheiten addiert und die Zeile blinkt kurz auf. Ist er schon abgehakt, kommt er zurück auf die Liste.

**Automatische Kategorien**
- Eingebauter deutscher Katalog (~350 Begriffe) in 13 Gängen: Obst & Gemüse, Brot & Backwaren, Kühlregal, Fleisch & Fisch, Tiefkühl, Grundnahrung, Frühstück, Gewürze & Backen, Süßes & Snacks, Getränke, Drogerie, Haushalt, Sonstiges.
- Zusammengesetzte Wörter werden über den Wortschluss erkannt: „Vollmilch" → *milch* → Kühlregal, „Erdbeermarmelade" → *marmelade* → Frühstück. Danach wird der Wortanfang geprüft („Hähnchenschenkel" → *hähnchen* → Fleisch & Fisch).
- Ändert man die Kategorie eines Artikels, merkt sich die App das für die Zukunft.
- Die Reihenfolge der Kategorien lässt sich ändern (so wie man durch den Laden läuft). Eigene Kategorien lassen sich anlegen, umbenennen und löschen.

**Einkaufen**
- Liste nach Kategorien gruppiert, in der eingestellten Reihenfolge.
- Tippen auf eine Zeile hakt ab. Der Artikel rutscht nach kurzer Verzögerung in den Bereich „Im Korb" (eingeklappt möglich).
- Fortschrittsbalken unter dem Titel.
- „Einkauf abschließen" entfernt alle abgehakten Artikel. Rückgängig per Hinweis.
- Leichtes haptisches Feedback beim Abhaken (Android).

**Artikel bearbeiten**
- Stift-Symbol oder langes Drücken öffnet ein Sheet: Name, Menge mit Einheit, Kategorie, Notiz, Löschen.

**Teilen und Daten**
- Liste als Text teilen (Android-Teilen-Menü, im Browser Web Share oder Zwischenablage).
- Backup als JSON exportieren und importieren.
- Gelernte Artikel ansehen, einzeln löschen oder alle zurücksetzen.

**Darstellung und Plattform**
- Hell, Dunkel, System.
- Android-App über Capacitor (Splash, Systemleisten, Zurück-Taste) und PWA im Browser aus derselben Codebasis.
- Komplett offline. Keine Telemetrie, kein Konto.

### 4.2 Später (v0.2+)

| Feature | Notiz |
| --- | --- |
| Gemeinsame Listen / Sync zwischen Geräten | Braucht ein Backend (z. B. Supabase oder ein kleiner CRDT-Server). Größter Hebel für Haushalte, deshalb eigenes PRD. |
| Android-Share-Target | Text aus anderen Apps an Korb teilen → Artikel. |
| Homescreen-Widget | Offene Artikel der aktuellen Liste, Abhaken im Widget. |
| Kategorie-Reihenfolge pro Laden | Liste → Laden zuordnen. |
| Bildschirm anlassen beim Einkaufen | Plugin `keep-awake`. |
| Spracheingabe | „Milch, Eier und Butter". |
| Preise / Budget | Bewusst nicht im MVP. |

### 4.3 Nicht-Ziele

Rezepte, Vorratshaltung, Angebote, Barcode-Scanner, Konten.

## 5. Datenmodell (IndexedDB über Dexie)

```
lists       id, name, position, createdAt, updatedAt
items       id, listId, name, nameKey, qty?, unit?, note?, categoryId, checkedAt (null = offen), createdAt
products    nameKey, name, categoryId, useCount, lastUsedAt, qty?, unit?      ← „gelernte Artikel"
categories  id, name, position, builtin, color
settings    key='app': theme, lastListId, checkedCollapsed, onboarded
```

- `nameKey` = Name klein, Umlaute bleiben, Leerzeichen normalisiert. Damit werden Duplikate erkannt und Vorschläge gesucht.
- Jeder hinzugefügte Artikel aktualisiert `products` (Zähler, zuletzt benutzt, letzte Menge, Kategorie).
- Backup-Format: `{ app: 'korb', formatVersion: 1, exportedAt, lists, items, products, categories, settings }`, beim Import mit zod geprüft.

## 6. Technik

Gleicher Stack wie Gym Tracker, damit beide Projekte gleich gepflegt werden:

| Bereich | Wahl |
| --- | --- |
| UI | React 19, TypeScript, Vite |
| Daten | Dexie 4 + `dexie-react-hooks` (`useLiveQuery`) |
| Routing | React Router (HashRouter) |
| Native | Capacitor 8 (Android): App, Haptics, Share, Filesystem, SplashScreen, SystemBars |
| Web | vite-plugin-pwa (Service Worker nur im Web-Build) |
| Qualität | Vitest + Testing Library + fake-indexeddb, oxlint, Prettier |
| Release | GitHub Action: Tag `v*` → signierte APK am GitHub Release (Obtainium) |

Native Code liegt nur in `src/native/` und wird nur bei `__NATIVE__` geladen.

## 7. Qualitätsanforderungen

- Jede Aktion ist sofort sichtbar. Schreibzugriffe gehen direkt in IndexedDB, es gibt keine Ladezustände.
- Zerstörende Aktionen (Artikel/Liste löschen, Einkauf abschließen) haben einen Rückgängig-Hinweis statt einer Rückfrage.
- Touch-Ziele ≥ 44 px, Text ≥ 15 px, Kontrast WCAG AA in beiden Themes.
- Unit-Tests für Mengen-Parser, Kategorisierung, Duplikat-Logik, Backup.

## 8. Meilensteine

1. **M1 – Gerüst:** Projekt, Tooling, Android-Projekt, Design-Tokens.
2. **M2 – Kern:** Listen, Artikel, Parser, Kategorien, Abhaken, Vorschläge.
3. **M3 – Feinschliff:** Bearbeiten-Sheet, Teilen, Einstellungen, Backup, Icons.
4. **M4 – Release:** APK-Workflow, erste Version auf dem Handy.
