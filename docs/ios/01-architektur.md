# 01 – Architektur der Web-App und Zuordnung auf iOS

## 1. Was RITMO ist

RITMO ist eine Padel-App für die DACH-Community. Der Kern ist ein
**Turnier-Organizer für den Platz**: Ein Host erstellt am Handy ein
Americano, Mexicano, King of the Court usw. Die App lost die Runden aus
und nimmt die Ergebnisse auf. Daraus rechnet sie die Tabelle und
spiegelt den Stand bei Bedarf live auf die Handys der Spieler und auf
einen Bildschirm an der Anlage.

Darum herum gibt es:

- **Single Match**: Zählen von Best-of-3 oder Americano-Punkten. Es
  lässt sich auch per Bluetooth-Ring oder Presenter bedienen und
  optional mit Sprachansagen.
- **Profil**: RITMO-Level, Spielstil-Quiz („RITMO DNA“), Match-Verlauf
  und ein Level-Diagramm.
- **Bibel**: Regelwerk, Journey (Technik, Taktik, Ausrüstung),
  Spielstile mit Spielzug-Simulator und App-FAQ. Die Grafiken sind
  animiert, teils in 3D.
- **Konto** über Supabase (nur E-Mail/Passwort).
- **Platzhalter** für Suche, Marketplace und Clubs, beschriftet mit
  „bald“.

## 2. Technik der Web-App

| Bereich | Web | Anmerkung |
|---|---|---|
| Sprache | JavaScript (ESM), kein TypeScript | dichter, kurzer Stil |
| UI | React 18, nur Inline-Styles, ein globaler `<style>{CSS}</style>`-Block aus `src/theme.js` | |
| Build | Vite 5, Deploy auf GitHub Pages | |
| Routing | kein Router: ein String-State `scr` in `App()` | `src/App.jsx:23158` |
| Zustand | `useState`/`useReducer` in `App()`, als Props nach unten | kein Redux/Context für Daten |
| Persistenz | `localStorage` über `lsGet`/`lsSet` (`src/utils.js`), Schlüssel `ritmo_*` | jeder State hat einen Schreib-Effekt |
| Backend | Supabase (Auth, Postgres mit RLS, Realtime, Edge Function) | `src/auth.js`, `src/db.js` |
| Nachgeladen | three.js (3D), jsPDF (PDF), tesseract.js (OCR), qr-scanner | per `import()` beim ersten Gebrauch |
| Offline | Service Worker `public/sw.js` (Cache `ritmo-v7`) | entfällt auf iOS |

Die Modul-Tabelle mit allen Quelldateien steht in der `CLAUDE.md` im
Wurzelverzeichnis. Kurzfassung:

- **Reine Logik**: `game.js`, `tournament.js`, `levels.js`,
  `courtLayout.js`, `padelStyles.js`, `liga.js`, `dnaCup.js`,
  `utils.js`. Das wird `RitmoCore`.
- **Inhalte**: `legal.js`, `whatsNew.js`, `events.js`, `wallpapers.js`,
  `skillDescriptions.js`, `stylePlays.js` und die Kapiteltexte in
  `App.jsx`. Das werden JSON-Daten.
- **Dienste**: `auth.js`, `db.js`, `ocr.js`, `tourneyPdf.js`,
  `audio.js`.
- **Darstellung**: `App.jsx` (≈24.000 Zeilen, alle Screens), `theme.js`,
  `icons.jsx`, `scenes.jsx`, `liquidGlass.jsx`, `GlassSurface.jsx`,
  `rules3d.js`, `sim3d.js`, `tactics3d.js`.

## 3. Der Wurzel-Zustand (`App()`)

`App()` am Ende von `src/App.jsx` hält alles, was über Screens hinweg
lebt:

| State | Persistiert in | Bedeutung |
|---|---|---|
| `scr` | – | aktueller Screen (Route) |
| `activeTab` | – | `home` \| `profil` \| `live` \| `suche` \| `bibel` |
| `loggedIn` | `ritmo_logged_in` | Merker; wird beim Kaltstart gegen Supabase geprüft (04) |
| `onboarded` | `ritmo_onboarded` (+ `profile.onboarded`) | Onboarding erledigt |
| `rulesRead`, `journeyRead`, `welcomeSeen` | `ritmo_rules_read`, `ritmo_journey_read`, `ritmo_welcome_seen` | Landing-Seiten überspringen |
| `profile` | `ritmo_profile` + Supabase `ritmo_profiles` (Sync 800 ms entprellt) | eigenes Profil |
| `cfg` | `ritmo_cfg` | Single-Match-Setup (Teamnamen, Format `bo3`/`am`, `amLimit`) |
| `bo3`, `am` | `ritmo_bo3`, `ritmo_am` | Spielstände der beiden Reducer |
| `tourneys` | `ritmo_tourneys` (Migration von altem `ritmo_tourney`) | alle Turniere (Entwurf, laufend, beendet) |
| `currentTourneyId` | – | geöffnetes Turnier |
| `trash` | `ritmo_trash` | Papierkorb (7 Tage) |
| `quickStarts` | `ritmo_quickstarts` | Schnellstart-Karten |
| `wnSeen` | `ritmo_whatsnew` | gesehene Newsletter-Ausgaben |
| `joinedSession` | `ritmo_joined` | als Spieler beigetretene Live-Session |
| `onlinePin` | – | PIN der offenen Host-Lobby |
| `ringId`, `inputMode`, `voiceOn`, `voiceBaseUrl`, `tabletMode`, `notify` | `ritmo_ring`, `ritmo_input`, `ritmo_voice`, `ritmo_voice_url`, `ritmo_tablet`, `ritmo_notify` | Einstellungen |
| `currentUid` | – | Supabase-User-ID aus dem Auth-Listener |
| `startSplash` | – | Name des gerade gestarteten Turniers (Start-Vorhang) |
| `setupPreset` | – | Vorbelegung aus einem Schnellstart; lebt nur, solange der Konfigurator offen ist |
| `tourneyEditMode` | – | Konfigurator im Modus „Turnier bearbeiten“ |

Alle Felder und weitere Schlüssel stehen in
[02-datenmodell.md](02-datenmodell.md).

### Wichtige Abläufe in `App()`

- **`startTourney(t)`**: vergibt `id` (`'t-'+Date.now()`) und Name
  (Standard `Turnier <Datum de-DE>`). Das Turnier kommt an den Anfang
  der Liste, dann wechselt die App zu `tournament-play` und zeigt
  **danach** den Start-Vorhang. Der Vorhang verdeckt den Schnitt, er
  verzögert ihn nicht.
- **`saveTourneyDraft(t)`**: speichert mit `draft:true, rounds:[],
  current:0`. Das Turnier steht danach als Entwurf in Live.
- **`openTourney(id)`**: Entwurf öffnet den Konfigurator, beendet den
  Endstand, laufend `tournament-play`.
- **`editTourney()` / `saveTourneyEdit(updates, scope)`**: `scope`
  `'next'` gilt ab der nächsten Runde, `'current'` lost die laufende
  Runde neu aus. Übernommen werden u. a. `players`, `format`,
  `winMode`, `numCourts`, `roundDurationMin`, `courtNames`,
  `courtSingles`, `courtLayout`, `name`, `cover`, `teams`,
  `pauseMode`, `pausePts`, `startTime`, `endTime`, `roundPrio`,
  `mixed`, `groupMode`, `kingCourt`. Details in 03.
- **`nav(s)`**: `rules` springt nach dem ersten Lesen direkt auf
  `rules-overview`, `journey` entsprechend auf `journey-overview`.
- **`goHome()`**: `scr='home'`, `activeTab='home'`, Bearbeiten-Modus
  aus.
- **`handleTab(t)`**: Tab → Screen (`profil` → `profile`, `suche` →
  `search-hub`, `bibel` → `ritmo-bibel`).
- **`hasMatch`**: ein Single Match zählt als laufend, sobald irgendein
  Zähler > 0 ist oder eine Undo-Historie existiert.
- **Auth-Listener**: holt bei `SIGNED_IN` erst das DB-Profil und
  routet dann nach `home` oder `welcome`. Bei `PASSWORD_RECOVERY`
  geht es zu `password-recovery`. Die Kaltstart-Prüfung hat einen
  Abmelde-Zweig, der nur greift, wenn alle drei gelten: online, ohne
  Fehler, kein Dev-User (siehe 04).
- **Frühe Rückgaben**:
  - `?display=PIN` zeigt nur `TournamentDisplay`, ohne Splash und ohne
    Login.
  - `APP_PAUSED` zeigt Splash und dann `BetaPause`.
- **`?join=PIN`**: führt nach dem Splash direkt zu `remote`
  (Beitreten), auch ohne Login.

## 4. Navigation

### Tabs

Fünf Tabs, jeder mit eigener Leiste. Die Tab-Screens bleiben nach dem
ersten Besuch gemountet (`KeepTab`, schaltet nur die Sichtbarkeit):

| Tab | Screen | Inhalt |
|---|---|---|
| Home | `home` | Spielen (Match/Turnier), Events, Deine Spiele |
| Profil | `profile` | Level, Kennzahlen, Unterseiten |
| Live | `live` | laufende/beendete Turniere, Entwürfe, Match, Papierkorb |
| Bibel | `ritmo-bibel` | Regelwerk, Journey, Spielstile, FAQ |
| Suche | `search-hub` | Platzhalter (eigener Kreis rechts neben der Kapsel) |

Auf iOS ist das eine `TabView`. Ab iOS 26 hat sie die Suche als
`Tab(role: .search)` und `tabBarMinimizeBehavior(.onScrollDown)`, was
dem Web-Verhalten entspricht. Jeder Tab bekommt einen eigenen
`NavigationStack`. Dass die Tabs gemountet bleiben, macht SwiftUI von
selbst.

### Alle Routen

Die Detailbeschreibung steht in 06a/06b/08. Hier nur die Zuordnung:

- **Start und Konto** (`fullScreenCover` bzw. ein eigener Root-Zustand
  vor der TabView):
  - `splash`, `beta-landing`, `login`, `register`, `verify-email`,
    `password-recovery`
  - Verified-Landing über `?verified=1`, auf iOS ein Universal Link
  - `welcome` (Onboarding)
- **Home**:
  - `single-setup` → `match`
  - `tournament-hub` → `tournament-setup` (Assistent als Vollbild
    darüber) → `tournament-play` → `tournament-leaderboard`
  - `remote` (Beitreten) → Teilnehmeransicht
  - `online-lobby`
  - `dnacup`, `liga`
  - `events`, `news`, `weltrangliste`, `booking-assist` (mehrere davon
    sind „bald“-Seiten)
- **Profil**:
  - `profile-dna`, `profile-history`, `profile-about`
  - `profile-ritmodna`, `profile-edit`
  - `match-prefs`
  - `settings` mit `settings-anpassung`, `-steuerung`,
    `-benachrichtigungen`, `-privatsphaere`, `-sicherheit`,
    `-rechtliches`, `-konto`
  - `ritmopost`
- **Bibel**:
  - `rules` (Landing) → `rules-overview` → Kapitel (`rules-*`)
  - `journey` → `journey-overview` → Kapitel (`journey-*`) →
    `journey-spielstile` → Spielstil → `style-sim`
  - `app-faq`
  - `tactics` (ausgeblendet)
- **Ohne App-Rahmen**: `?display=PIN`. Auf iOS entfällt das; die
  Anzeige bleibt Web, siehe 09.

## 5. Datenfluss Turnier (vereinfacht)

```
Hub / Schnellstart ──► TournamentSetup (+ Wizard-Overlay)
                         │  genRound(format, players, {...})  ← RitmoCore
                         ▼
                   startTourney(t)  → ritmo_tourneys
                         │
                         ▼
                   TournamentPlay
                     ├─ Ergebnisse eintragen → round.courts[i].s1/s2/done
                     ├─ nextPreview vorab auslosen (nur PREVIEWABLE_FORMATS)
                     ├─ nextRound(): Vorschau einlösen bzw. genRound
                     ├─ calcLeaderboard(t) + lbCompare(winMode) → Tabelle
                     ├─ Live teilen: Publish-Loop → ritmo_sessions (Supabase)
                     └─ endTournament() → finished:true, sofort publishen
                         ▼
                   TournamentLeaderboard (Endstand, PDF teilen)
```

## 6. Zuordnung Web → iOS (Empfehlung)

| Web | iOS |
|---|---|
| `scr`-String + bedingtes Rendern | `TabView` + `NavigationStack(path:)` je Tab; Konto/Onboarding als Root-Zustand (`enum AppPhase { splash, auth, onboarding, main }`) |
| State in `App()` + Props | `@Observable`-Stores, per `.environment` gereicht: `ProfileStore`, `TournamentStore`, `MatchStore`, `SettingsStore`, `SessionStore` (Auth), `LiveSessionService` |
| `useReducer(bo3R)` / `amR` | `struct Bo3State` + `mutating func apply(_ action:)` in `RitmoCore`, wertsemantisch, Undo über gespeicherte Snapshots wie im Web |
| `localStorage` + `ritmo_*` | JSON-Dateien im Application-Support-Ordner (eine je Store) oder SwiftData. Einfache Schalter über `@AppStorage`. Empfehlung: **Codable + Datei**, weil sich die Web-Strukturen 1:1 abbilden lassen und ein Import alter Daten möglich bleibt |
| `tournament.js`, `game.js` … | Swift Package `RitmoCore` ohne UIKit/SwiftUI, mit XCTest/Swift Testing und den Testfällen aus 03 |
| Supabase JS | `supabase-swift` (Auth, PostgREST, Realtime) |
| Inline-Styles + CSS-Variablen | `DesignSystem`-Modul: `Color`-Tokens, `Font`-Erweiterungen, `ViewModifier` für Glas, Abstände als Konstanten (05) |
| `GlassSurface`/`LiquidGlass` | iOS 26: `.glassEffect()`, `GlassEffectContainer`; davor `.ultraThinMaterial` + Haarlinie |
| three.js-Szenen | SceneKit oder RealityKit; Version 1 darf 2D (Canvas + TimelineView) nehmen (08) |
| jsPDF | `UIGraphicsPDFRenderer` + `ShareLink` |
| tesseract.js | Vision `VNRecognizeTextRequest` (de-DE), Namens-Heuristik aus 04 |
| qr-scanner | `DataScannerViewController` (VisionKit) bzw. AVFoundation |
| Web Audio | `AVAudioEngine` + `AVAudioSourceNode` für die synthetischen Töne, `AVAudioPlayer` für mp3 |
| `navigator.vibrate` (`buzz`) | `UIImpactFeedbackGenerator` / `.sensoryFeedback` |
| Wake Lock | `UIApplication.shared.isIdleTimerDisabled` |
| `navigator.share` | `ShareLink` / `UIActivityViewController` |
| Service Worker, Kill-Switch, `APP_PAUSED`, Standalone-Höhe, Tastatur-Scroll | entfällt; Ersatz für Pause/Abschalten ist eine Remote-Config, siehe 09 |
| `?join=PIN` | Universal Link `https://<domain>/?join=PIN` + eigenes URL-Schema; QR-Scan in der App |
| `?display=PIN` | bleibt eine Web-Seite. Die iOS-App schreibt in dieselbe Session; der Link im Live-Sheet zeigt auf die Web-Domain |

## 7. Was die Web-App auszeichnet und erhalten bleiben muss

1. **Eine Auslosung, überall gleich.** `nextPreview` ist die Runde, die
   später gespielt wird. Für die Anzeige wird nie neu gewürfelt.
2. **Ein Vergleicher für alle Tabellen** (`lbCompare`). Endstand, live,
   Teilnehmer, Bildschirm, PDF und Text-Teilen sortieren gleich.
3. **Daten tolerant lesen.** Normalisierer (`normLayout`,
   `normQuickStarts`, `purgeTrash`, `m.lvl ?? ci` usw.) laufen bei
   **jeder** Benutzung. Alte Datensätze ohne neue Felder dürfen nie
   abstürzen.
4. **Papierkorb statt Löschen.** Endgültig löscht nur der rote Knopf im
   Papierkorb.
5. **Offline zuerst.** Ohne Netz läuft alles außer Konto und Live.
6. **Ruhige Oberfläche.** Orange ist Status und Marke, nicht Dekoration.
   Die Farben haben Rollen (05).
