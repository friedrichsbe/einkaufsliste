# Korb – Einkaufsliste

Schnelle, lokale Einkaufsliste für Android (Capacitor) und als PWA. Kein Konto, keine Cloud.

- **Schnell eintragen:** Eingabe unten, Mengen werden erkannt (`2 Milch`, `500g Hack`, `Milch x2`), mehrere Zeilen auf einmal einfügen.
- **Sortiert nach Gängen:** ~350 deutsche Artikel sind vorkategorisiert, zusammengesetzte Wörter werden erkannt („Hafermilch“ → Kühlregal). Korrekturen merkt sich die App.
- **Vorschläge:** „Oft gekauft“ und Autovervollständigung aus der eigenen Historie.
- **Einkaufen:** Antippen hakt ab, „Im Korb“ sammelt Erledigtes, „Abschließen“ räumt auf. Alles mit Rückgängig.

## Entwicklung

```powershell
npm install
npm run dev
```

| Befehl                               | Zweck                                     |
| ------------------------------------ | ----------------------------------------- |
| `npm test`                           | Unit-Tests (Vitest)                       |
| `npm run typecheck` / `npm run lint` | TypeScript / oxlint                       |
| `npm run build`                      | PWA-Build                                 |
| `npm run cap:sync`                   | Android: Web-Build + Sync nach `android/` |
| `npm run icons`                      | App-Icons neu erzeugen                    |

## Doku

- [docs/PRD.md](docs/PRD.md): Umfang, Datenmodell, Roadmap
- [docs/DESIGN.md](docs/DESIGN.md): Design-Spec (Farben, Screens, Komponenten)
- [docs/ANDROID.md](docs/ANDROID.md): Android-Build und Release

## Aufbau

```
src/
  domain/    reine Logik: Parser, Katalog, Kategorisierung, Teilen-Text (ohne DB)
  data/      Dexie-DB, Services (Listen, Artikel, gelernte Artikel, Kategorien, Backup), Hooks
  list/      Hauptscreen: Liste, Eingabeleiste, Sheets
  settings/  Einstellungen, gelernte Artikel
  ui/        Sheet, Toast, Icons
  app/       App-Shell, Theme, PWA, Plattform-Wrapper
  native/    nur Android (Capacitor), nur im native Build geladen
```
