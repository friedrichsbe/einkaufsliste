# Android-App (Capacitor)

Eine Codebasis, zwei Ziele:

| Ziel | Build | Basis-Pfad | Service Worker |
| --- | --- | --- | --- |
| PWA (GitHub Pages) | `npm run build` (Deploy setzt `BASE_PATH`) | `/<repo>/` | ja |
| Android-APK | `npm run build:native` (`--mode native`) | `./` | nein |

- Native Code liegt nur in `src/native/` und wird nur bei `__NATIVE__` (Build-Konstante) geladen. Plattformneutrale Aufrufe (Teilen, Datei speichern, Haptik) laufen über `src/app/platform.ts`.
- Zurück-Taste (`initNative.ts`): Sie schließt zuerst ein offenes Sheet, dann die Tastatur bzw. die Vorschläge, dann geht sie eine Seite zurück, zuletzt minimiert sie die App.
- Tastatur: `adjustResize` im Manifest. Falls die WebView sich trotzdem nicht verkleinert (edge-to-edge), schiebt `src/app/keyboard.ts` die Eingabeleiste per `--kb` nach oben.
- Icons: `npm run icons` erzeugt PWA- und Android-Launcher-Icons (inkl. Adaptive- und Monochrome-Icon).

## Lokal bauen

```powershell
npm run cap:sync          # Web-Build (native) + in android/ kopieren
npm run android:open      # Android Studio
```

Gradle von der Kommandozeile mit dem JDK aus Android Studio:

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"; cd android; .\gradlew assembleDebug
```

Die Debug-APK liegt danach in `android/app/build/outputs/apk/debug/app-debug.apk`.

Signierte Release-Builds lokal: `android/keystore.properties` (nicht im Repo) mit `storeFile`, `storePassword`, `keyAlias`, `keyPassword`.

## Release

Ein Tag `v*` (z. B. `git tag v0.1.0; git push origin v0.1.0`) startet `.github/workflows/android-release.yml`. Der Workflow baut die signierte APK (`versionCode` = Run-Nummer, `versionName` = Tag ohne `v`) und hängt sie an das GitHub Release, von dort holt Obtainium sie.

Benötigte Secrets (Repository → Settings → Secrets and variables → Actions):

| Secret | Inhalt |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 der `.jks` |
| `ANDROID_KEYSTORE_PASSWORD` | Store-Passwort |
| `ANDROID_KEY_ALIAS` | z. B. `korb` |
| `ANDROID_KEY_PASSWORD` | Key-Passwort |

Keystore einmalig erzeugen (JDK aus Android Studio):

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore korb-release.jks -alias korb -keyalg RSA -keysize 4096 -validity 36500
```

**Der Keystore gehört nicht ins Repo und muss extern gesichert werden.** Ohne ihn lassen sich keine Updates mehr über die installierte App installieren.

## Widgets, Shortcuts, Teilen (v0.4)

Nativer Code in Kotlin unter `android/app/src/main/java/dev/kiste/korb/`:

| Datei | Aufgabe |
| --- | --- |
| `KorbBridgePlugin.kt` | Capacitor-Plugin `KorbBridge`: `updateWidget`, `takePending`, `setListShortcuts`, Event `appAction` |
| `KorbStore.kt` | SharedPreferences: Widget-Payload, im Widget abgehakte Artikel, wartende Start-Aktion |
| `KorbIntents.kt` | Intents `dev.kiste.korb.ADD`, `dev.kiste.korb.OPEN_LIST` und `ACTION_SEND` → Aktion für die Web-App |
| `ListWidget.kt` + `ListWidgetService.kt` | Listen-Widget (scrollbare Liste, Kategorie-Überschriften, Abhaken per Tipp, „+“) |
| `QuickAddWidget.kt` | 1×1-Widget „+“ |

Datenfluss:

- **App → Widget:** Dexie `liveQuery` (`src/native/korbBridge.ts`) baut den Payload (`src/domain/widget.ts`, `v: 1`) für die aktuelle Liste und ruft `updateWidget` auf. Gleiche Payloads werden nicht doppelt gesendet; beim `pause`-Event wird erzwungen synchronisiert.
- **Widget → App:** Ein Tipp auf einen Artikel ruft `KorbStore.markChecked` auf. Der Artikel verschwindet sofort aus dem Widget, die ID wird vorgemerkt. Beim Start und bei `resume` holt `applyPending()` die Vormerkungen ab und hakt die Artikel in IndexedDB ab, sofern sie noch offen sind.
- **Start-Aktionen:** Widget-„+“, Shortcuts und „Teilen an Korb“ legen eine Aktion ab (Kaltstart: `load()`, laufende App: `handleOnNewIntent` + Event). Die Web-App verarbeitet sie in `src/app/actions.ts`: Eingabe fokussieren (mit `@capacitor/keyboard`), Liste wechseln oder das Import-Sheet öffnen.
- **Shortcuts:** statisch „Artikel hinzufügen“ (`res/xml/shortcuts.xml`), dynamisch bis zu drei Listen.

Im Browser simulieren (nur Dev-Server): `/?demo&action=add` und `/?demo=empty&share=<Text>`.

## Spracheingabe (v0.5)

`KorbBridgePlugin.recognizeSpeech` startet `RecognizerIntent.ACTION_RECOGNIZE_SPEECH` (de-DE, freie Sprache) und liefert den erkannten Text zurück; `speechAvailable` prüft, ob es dafür eine App gibt (`<queries>` im Manifest, Android 11+). Der System-Dialog nimmt selbst auf, Korb braucht deshalb keine `RECORD_AUDIO`-Berechtigung.

## Spracheingabe in der App (v0.6)

`KorbBridgePlugin.listen` nutzt `android.speech.SpeechRecognizer` direkt in der App (de-DE, `EXTRA_PARTIAL_RESULTS`). Während des Sprechens gehen die Events `speechPartial` (`{ text }`) und `speechLevel` (`{ level }`, 0…1 aus `onRmsChanged`, höchstens alle 70 ms) an die Web-App; am Ende löst `listen()` mit `{ text }` auf. `stopListening` beendet mit dem bisher Gehörten, `cancelListening` verwirft. Geht die App in den Hintergrund, wird das Mikrofon freigegeben.

Dafür fragt Korb beim ersten Mikrofon-Tipp nach `RECORD_AUDIO` (Capacitor-Alias `microphone`). Wird sie abgelehnt oder gibt es keinen Erkennungsdienst, startet `listen()` stattdessen den bisherigen System-Dialog (`recognizeSpeech`) – ohne Berechtigung. Im Manifest steht dafür zusätzlich `<queries>` für `android.speech.RecognitionService`.

## Barcode (v0.7)

`KorbBridgePlugin.scanBarcode` öffnet den Google Code Scanner (`com.google.android.gms:play-services-code-scanner`, EAN-13/EAN-8/UPC-A/UPC-E, Auto-Zoom) und liefert `{ code }`, bei Abbruch `""`. Der Scanner läuft in Google Play-Diensten mit eigener Kamera-Oberfläche – Korb braucht keine `CAMERA`-Berechtigung. Das Manifest-Meta-Data `com.google.mlkit.vision.DEPENDENCIES = barcode_ui` lässt das Modul schon bei der Installation laden statt beim ersten Scan. Ohne Play-Dienste lehnt der Aufruf ab, die App zeigt die Meldung als Toast.

## Widget-Einstellungen (v0.8)

| Datei | Aufgabe |
| --- | --- |
| `WidgetPrefs.kt` | Einstellungen je Widget-ID (SharedPreferences `korb_widgets`): Größe, Kategorien, Aktionen, Liste, Hintergrund. Gelöscht in `onDeleted`. |
| `WidgetSettingsActivity.kt` | Einstellungsseite für beide Widgets (`android:configure` + `widgetFeatures="reconfigurable\|configuration_optional"`). Vorschau mit den echten Layouts über dem Hintergrundbild (`windowShowWallpaper`). Setzt sofort `RESULT_OK`, damit „Zurück“ beim Platzieren das Widget nicht entfernt. Die Leisten-Vorschau wird mit dem Application-Context angewendet: Der AppCompat-Inflater der Activity würde `AppCompatImageView` einsetzen, das RemoteViews ablehnt (Absturz in v0.8.0). |
| `QuickAddWidget.kt` | Eingabe-Leiste. Android 12+: drei Layouts nach Breite (`RemoteViews(Map<SizeF, RemoteViews>)`), älter: nach `OPTION_APPWIDGET_MIN_WIDTH`. |

- **Payload v2** (`src/domain/widget.ts`): `{ v: 2, currentListId, lists: [{ listId, listName, open, total, items }] }` – alle Listen, damit ein Widget eine feste Liste zeigen kann. `KorbStore` liest einen alten v1-Payload weiter (als eine Liste).
- **Layouts je Größe** (`widget_list_{compact,large}.xml` neben `widget_list.xml`, Zeilen ebenso), weil `setViewLayoutHeight` erst ab API 31 geht (minSdk 24).
- **Start-Aktionen:** `dev.kiste.korb.ADD` / `.VOICE` / `.SCAN` mit optionaler `listId` → `{ type: 'add', mode: 'text' | 'voice' | 'scan', listId }`. Die App wechselt ggf. die Liste und schickt `korb:focus-add`, `korb:start-voice` oder `korb:start-scan` an die Eingabeleiste. PendingIntents haben pro Widget eigene Request-Codes, sonst überschreiben sich die Listen-IDs.
- **Korb-Bild:** `widget_korb_{sleepy,happy,waiting}.xml` sind Vektor-Nachbauten von `src/ui/Buddy.tsx`, Farben aus `values(-night)/widget.xml`.
