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
