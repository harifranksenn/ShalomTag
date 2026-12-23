# ShalomTag – Smartphone-App zum Hebräischlernen zu zweit

**ShalomTag** ist eine mobile Progressive Web App (PWA) für iPhone und Android mit integriertem Live-Synchronisationsserver für Paare.

## Funktionen

- **Jeden Tag ein neuer Ausdruck (60-Tage-Kurs):** Startet mit praktischen Alltagsausdrücken wie *„Guten Tag“* (*Schalom*), *„Wie geht es Ihnen?“* (*Ma schlomcha? / Ma schlomech?*), *„Gute Nacht“* (*Laila tow*), *„Guten Morgen“*, *„Vielen Dank“* bis hin zu Café, Reisen, Familie und Wünschen.
- **Tages-Test mit 80%-Regel (Multiple Choice):** Vor jedem neuen Tages-Ausdruck werden die bisherigen Ausdrücke abgefragt. Erst ab **mindestens 80% richtigen Antworten** wird der neue Ausdruck freigeschaltet. Bei weniger als 80% lassen sich die schwierigen Ausdrücke direkt anhören und der Test beliebig oft wiederholen.
- **Native hebräische Sprachausgabe (120 MP3s inklusive):** Jeder der 60 Ausdrücke besitzt zwei vorab generierte, kristallklare native israelische Stimmen (**♀ Hila** und **♂ Avri**) sowie eine **Langsam-Funktion (0,72×)** – komplett offline-fähig.
- **Aussprache im Fokus, hebräische Schrift ergänzend:** Große, deutschfreundliche Lautschrift (*scha-LOM*, *LAI-la tow*) steht im Vordergrund; die hebräische Schrift mit Punktierung (*שָׁלוֹם*) wird übersichtlich und optional ausblendbar mit angezeigt.
- **Paar-Synchronisation (Live + Offline):**
  - **Live-Sync per Paar-Code & QR-Code:** Ein Partner erstellt einen Paar-Code (z. B. `SHALOM-4829`), der andere scannt einfach den QR-Code oder öffnet den Einladungs-Link. Fortschritt, Tages-Status, Serien und Aktivitäten synchronisieren sich in Echtzeit über Server-Sent Events (SSE) + SQLite.
  - **Wählbare Sync-Regel:** *„Gemeinsam freischalten“* (einer besteht 80% → für beide sichtbar, Partner kann trotzdem selbst testen) oder *„Jeder besteht selbst“*.
  - **Offline-First & WhatsApp-Code-Fallback:** Funktioniert unterwegs auch komplett ohne Internet und synchronisiert automatisch wieder, sobald Verbindung besteht. Zusätzlich gibt es einen serverlosen Sync-Code (`ST1:...`) zum Teilen über WhatsApp/Signal.

---

## Schnellstart (Lokal im Heim-WLAN für beide Smartphones)

1. Abhängigkeiten installieren (bereits erledigt, sonst `npm install`) und App bauen:
   ```bash
   npm run build
   npm start
   ```
2. Der Server läuft auf **Port 3001** (`http://0.0.0.0:3001`).
3. Finde die lokale IP-Adresse deines PCs heraus (z. B. `192.168.178.42`) und öffne auf beiden Smartphones im Browser:
   ```
   http://<DEINE-PC-IP>:3001
   ```
4. **Als Smartphone-App installieren:**
   - **iPhone (Safari):** Teilen-Symbol → *„Zum Home-Bildschirm“*
   - **Android (Chrome):** Menü (⋮) → *„App installieren“*

## Dauerhaft online betreiben (für unterwegs über Mobilfunk)

Mit Docker (z. B. auf NAS, Raspberry Pi, Fly.io, Railway oder Render):
```bash
docker compose up -d --build
```
Die SQLite-Datenbank wird dauerhaft im Volume `/data/shalomtag.db` gespeichert.

## Android-APK bauen & per USB installieren

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## Entwicklung & Tests

```bash
# Entwicklungsmodus (Frontend + Sync-Server in zwei Terminals)
npm run dev:server
npm run dev

# Alle automatisierten Tests ausführen
npm run test:all

# Native hebräische Audio-Dateien neu generieren (optional)
npm run generate-audio
```
