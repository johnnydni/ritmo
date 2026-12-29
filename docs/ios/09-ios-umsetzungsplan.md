# 09 – Umsetzungsplan iOS

## 1. Projekt

- **Xcode-Projekt** `Ritmo`, iOS-App, SwiftUI, Swift 6 (strict
  concurrency).
- **Mindestversion iOS 17.** Liquid Glass per `if #available(iOS 26, *)`.
  Wer nur iOS 26+ unterstützen will, spart den Rückfall, verliert aber
  Geräte.
- **Bundle-ID und Team** legt der Betreiber fest (RITMO GbR).
- **Nur Hochformat auf dem iPhone**, außer im Match-Vollbild (Querformat
  erlaubt). iPad: alle Ausrichtungen. Der `tabletMode` der Web-App wird
  zur natürlichen iPad-Darstellung.
- **Abhängigkeiten** (Swift Package Manager):
  - `supabase-swift` (Auth, PostgREST, Realtime)
  - sonst nur Apple-Frameworks: Vision, VisionKit, AVFoundation,
    PDFKit/UIKit-PDF, SceneKit oder RealityKit, CoreImage für QR-Codes
    (`CIQRCodeGenerator` statt api.qrserver.com).

### Ordnerstruktur

```
Ritmo/
├─ RitmoApp.swift              App-Einstieg, AppPhase, Deep Links
├─ Packages/RitmoCore/         reine Logik, kein UI (Swift Package)
│   ├─ Game/                   Bo3State, AmState, Aktionen, Aufschlag
│   ├─ Tournament/             Formate, Generatoren, Leaderboard, lbCompare, WinLines
│   ├─ Levels/  Styles/  CourtLayout/  Liga/  DnaCup/
│   └─ Tests/                  Testfälle aus 03
├─ Models/                     Codable-Structs aus 02
├─ Stores/                     @Observable: Profile, Tournament, Match, Settings, Session, Trash, QuickStarts
├─ Persistence/                JSONStore (Application Support), Import alter Web-Daten
├─ Services/                   SupabaseClient, AuthService, ProfileSync, LiveSessionService, OCRService, PDFExporter, AudioService, Haptics
├─ DesignSystem/               Colors, Fonts, Spacing, Glass, Motion, Icons (LineIcon-Shapes), Komponenten aus 07
├─ Features/
│   ├─ Launch/  Auth/  Onboarding/
│   ├─ Home/  Live/  Profile/  Settings/  Search/  Post/
│   ├─ Match/                  SingleSetup, Scoreboard, Vollbild
│   ├─ Tournament/             Hub, Wizard, Setup, Play, Leaderboard, Join, Participant, Lobby, Sheets
│   └─ Bible/                  Rules, Journey, Styles, Sim, FAQ, Scenes
├─ Resources/
│   ├─ Fonts/                  SpaceGrotesk-*.ttf, Centauri, LibreCaslon (Lizenzen beachten, 05)
│   ├─ Content/                JSON aus docs/ios/content
│   ├─ Assets.xcassets         Bilder aus public/assets, App-Icon, Farben
│   └─ Sounds/                 mp3 aus public/assets/sounds
└─ Config/Secrets.xcconfig     SUPABASE_URL, SUPABASE_ANON_KEY (nicht einchecken!)
```

## 2. Phasen

Jede Phase endet mit lauffähigem Build und den Abnahmekriterien. Claude
Code liest vor jeder Phase die genannten Dokumente.

### Phase 0: Gerüst (Doku 01, 05)
- Projekt, Package `RitmoCore`, Ordner, `Secrets.xcconfig` mit Beispiel
  `Secrets.example.xcconfig`, SwiftLint optional.
- Design-Tokens (Farben, Fonts, Abstände) und ein Vorschau-Katalog
  (`#Preview`) mit Glasfläche, Knöpfen, Überschriften.
- **Abnahme**: App startet; ein Testscreen zeigt alle drei Schriften,
  die vier Rollenfarben und eine Glaskarte auf dem Home-Foto.

### Phase 1: RitmoCore (Doku 03, 02)
- `Bo3State`/`AmState` mit allen Aktionen und Undo.
- Alle Turnier-Generatoren, `calcLeaderboard`, `lbCompare`, `winLine`,
  Pausen-Modi, King of the Court (inkl. Mixed, `kingCourt`), Knockout,
  Mixicano, Team-Formate, Einzel-Courts, `meetCost`/`anneal`.
- Levels, Spielstil-Auswertung, Court-Layout.
- **Zufall injizierbar** (`RandomNumberGenerator` als Parameter), damit
  Tests deterministisch laufen.
- **Abnahme**:
  - Alle Testfälle aus 03 sind grün.
  - Ein Monte-Carlo-Test zeigt die Kennzahlen aus 03: keine
    Partner-Wiederholung bei 8 Spielern / 7 Runden; Team-Americano mit
    100 % Matchup-Abdeckung bei 12/3/9.
  - Bei 24 Spielern braucht eine Runde unter 50 ms auf einem iPhone 12.

### Phase 2: Daten und Stores (Doku 02)
- Codable-Modelle, JSONStore, alle Stores, Papierkorb (7 Tage,
  `TRASH_MAX` 30), Schnellstarts mit Normalisierung.
- **Import alter Daten**: Einstellungen → „Daten aus der Web-App
  übernehmen“. Eingabe ist die Datei `ritmo-export-JJJJ-MM-TT.json`, die
  die Web-App unter Einstellungen → Privatsphäre schon erzeugt
  (`{exportedAt, app, profile, localStorage:{ritmo_*…}}`). Zusammenführen
  nach 02, Abschnitt Import.
- **Abnahme**:
  - Ein Turnier überlebt einen Neustart.
  - Ein alter Datensatz ohne `lvl`, `pauseMode` oder `teams` lädt ohne
    Absturz.

### Phase 3: Design-Komponenten (Doku 05, 07)
- TabBar-Verhalten, Knopfleiste (`MatchBar`) mit Werkzeug-Fach,
  `ScreenHeader`, `SectionRule`, `GlassCircle`, `GlassOrb`, Sheets,
  `CountControl`, `MinuteRuler`, `TimeDial`, `PtsSlider`,
  `MatchSlotGrid`, `CourtMap`, `LbRow`, `SwipeableCard`, Toasts.
- **Abnahme**: Ein Komponenten-Katalog zeigt jede Komponente in allen
  Zuständen, auch mit Dynamic Type (siehe 3.4) und Reduced Motion.

### Phase 4: Single Match (Doku 06a, 03, 04)
- Aufstellung, Scoreboard Hochformat, Vollbild mit ServeOrb, Siegkarte,
  Timer-Kapsel, Undo.
- Ring/Presenter über externe Tastatur (`.onKeyPress` /
  `UIKeyCommand`), Töne, Sprachansagen, Haptik.
- **Abnahme**:
  - Ein Best-of-3 bis zum Sieg mit Tiebreak und Golden Point lässt sich
    durchspielen.
  - Americano „21 gesamt“ endet bei pA+pB=21.
  - Undo stellt jeden Schritt wieder her.

### Phase 5: Turnier lokal (Doku 06b, 03, 07)
- Hub mit Schnellstarts, Assistent (7 Schritte), Konfigurator mit
  Schnellzugriff, Start-Vorhang, laufendes Turnier (Timer, Danach-Fach,
  Court-Karussell, Split-Regler, Platzkarte, Pause-Dialog,
  Werkzeug-Fach), Beenden in zwei Schritten, Endstand, Punktekorrektur,
  Bearbeiten, Papierkorb, Live-Liste.
- Screenshot-Scan (Vision) und PDF-Export.
- **Abnahme**: Der Testlauf aus CLAUDE.md läuft durch: Americano mit
  8 Spielern auf 2 Courts, alle Runden, Beenden, Endstand, PDF teilen.
  Dasselbe für King of the Court Mixed mit King Court = Court 2.

### Phase 6: Konto und Sync (Doku 04, 06a)
- Login, Registrierung, Mail-Bestätigung per Universal Link,
  Passwort-Reset, Onboarding inkl. Quiz.
- Profil-Sync (entprellt 800 ms), Match-Log in `ritmo_matches`.
- Konto löschen über die Edge Function plus lokales Löschen.
- **Sign in with Apple ist Pflicht**, sobald ein anderer
  Drittanbieter-Login (Google) angeboten wird (App Store Review
  Guideline 4.8). Für reines E-Mail/Passwort ist es nicht nötig.
- **Abnahme**:
  - Neues Konto → Mail → Link öffnet die App → Onboarding → Home.
  - Konto löschen meldet ab und leert die lokalen Daten.

### Phase 7: Live-Turniere (Doku 04, 06b)
- „Live teilen“ als Host (Publish-Loop), Beitreten per PIN/QR/Link,
  Teilnehmeransicht (Jetzt/Danach), Score-Submit, Online-Lobby.
- Der Bildschirm-Link zeigt auf die Web-Anzeige.
- **Abnahme**: Ein iOS-Host und ein Web-Teilnehmer sehen denselben
  Stand. Die Web-Bildschirmanzeige zeigt eine iOS-Session korrekt an,
  inklusive Uhr und Endstand.

### Phase 8: Profil, Einstellungen, Post, Rest (Doku 06a)
- Profil-Magazin mit SlotNumber-Level, DNA, Match-Verlauf mit
  LevelChart, Über mich, Wallpaper.
- Alle Einstellungen, RITMO Post / Was-ist-neu, Events (.ics über
  EventKit oder Datei, Karten-Link), Liga/DNA-Cup, „bald“-Seiten.

### Phase 9: Bibel (Doku 08)
- Inhalte aus JSON, Kapitel-Pager, Spielstile mit drei Reitern,
  Spektrum, FAQ mit Suche.
- Szenen zuerst 2D (Canvas + TimelineView). 3D (SceneKit) und
  Spielzug-Simulator kommen als eigener Schritt danach.

### Phase 10: Feinschliff und Release
- Barrierefreiheit (VoiceOver-Labels wie die `aria-label` im Web),
  Dynamic Type, Kontrast.
- App-Icon (aus `public/assets/icon-512.png`, besser neu als Vektor),
  Launch Screen schwarz.
- Datenschutz-Labels, TestFlight.

## 3. Fallstricke

### 3.1 Logik

1. **Zufall nie im Vergleicher.** Tiebreak-Zufall einmal vorab je
   Spieler auswürfeln (siehe `genKingOfCourtRound`). Ein
   `Bool.random()` im `sort`-Closure macht die Ordnung inkonsistent.
2. **Runde 1 nie in Anmelde-Reihenfolge.** Der Optimierer startet immer
   mit einer gemischten Liste.
3. **Kosten sind eine Rangfolge**: `W_PARTNER` 60 ≫ `W_OPP` 8 ≫
   `W_MEET` 1. Die Abstände nicht „glätten“.
4. **Spieler-`id` ist nur die Listenposition.** Über Turniere hinweg
   wird über den Namen abgeglichen (`meetLogFor`, letzte 6 Turniere).
5. **Sieg bei Gleichstand**: Team 1 (`t1`) gilt als Sieger (King of the
   Court, Knockout).
6. **`lvl ?? index`**: alte King-of-the-Court-Runden haben kein `lvl`.

### 3.2 Darstellung

7. **Centauri nie für Zahlen.** Die `0` ist ein leeres Rechteck. Zahlen
   immer Space Grotesk mit `.monospacedDigit()`.
8. **Kein Glas auf Glas.** Knöpfe in einer Glas-Kapsel sind nur Glyphen.
9. **Halbtransparente Flächen nicht übermalen**, um Linien zu
   verstecken. Lücken in Linien echt aussparen (Netz in
   `MatchSlotGrid`).
10. **390 pt Breite ist die Messlatte.** Die Grenzen der Knopfleiste
    (5 Knöpfe + Home) stehen in 07.

### 3.3 Daten und Netz

11. **Live-Sessions tragen keine Fotos** (`pubTourney`). Sie werden im
    Sekundentakt gesendet.
12. **Beim Beenden sofort publishen**, nicht über den verzögerten Loop.
13. **Uhr der Anzeige**: Der Host sendet jede Sekunde. Ein Empfänger
    zählt höchstens 3 s über den letzten Stand hinaus.

### 3.4 Plattform

14. **Dynamic Type**: Die Web-App hat feste px-Größen. Auf iOS die
    Basisgrößen aus 05 als Standard nehmen und über `@ScaledMetric`
    skalieren. Große Zahlen (Level 104 pt, Endstand-Name bis 88 pt)
    begrenzen (`.minimumScaleFactor`).

## 4. Was auf iOS entfällt oder sich ändert

| Web | iOS |
|---|---|
| Service Worker, Cache-Versionen, Kill-Switch (`shutdown/`), `APP_OFFLINE` | entfällt. Abschalten geht über App Store (aus dem Verkauf nehmen) plus Remote-Config |
| `APP_PAUSED` (Beta-Pause) | Remote-Config-Flag `app_paused` (z. B. Supabase-Tabelle `ritmo_config` oder eine statische JSON auf der Domain). Die App fragt beim Start und zeigt `BetaPause` |
| Force-Update | Remote-Config `min_version`. Ist die eigene Version kleiner, zeigt die App einen Hinweis mit Link in den App Store |
| Beta-Keys (`ritmo_beta_keys`) | bei Bedarf über TestFlight steuern; sonst wie Web (04) |
| Standalone-Höhe, `100dvh`, Tastatur-Scroll, `visualViewport` | entfällt; SwiftUI macht Safe Areas und Tastatur selbst (`.scrollDismissesKeyboard`, ScrollViewReader nur bei Bedarf) |
| CSP, Self-Hosting-Regeln für Fonts | entfällt; Fonts im Bundle |
| `GlassSurface` SVG-/Fallback-Wege, WebKit-Sonderfälle | entfällt; natives Material |
| Funky-/andere Themes | entfällt; nur `glass` |
| `?display=` Bildschirm-Anzeige | bleibt Web. Optional später: AirPlay-/Second-Screen-Szene (`UIWindowScene` für externes Display) |
| QR-Code von api.qrserver.com | lokal mit `CIFilter.qrCodeGenerator()` |
| jsPDF-Schriftbeschnitt (WinAnsi) | entfällt; Core Text kann Unicode |
| Taktik-Board (`TACTICS_ON=false`) | nicht portieren, solange es ausgeblendet ist |
| soziale Schicht (Suche, Clubs, Chat) | ist im Web ausgebaut; nicht neu bauen. Suche bleibt der Satz „Hier findest du bald einen Marketplace, Communities und Clubs.“ |

## 5. Offene Entscheidungen für den Betreiber

1. **Domain für Universal Links und Bildschirm-Anzeige** (z. B.
   `ritmopadel.app`). Sie braucht eine
   `apple-app-site-association`-Datei im Web-Deploy.
2. **Supabase-Redirect-URLs** für die App (URL-Schema oder Universal
   Link) in den Auth-Einstellungen eintragen.
3. **Import alter Web-Daten**: ja oder nein. Der Export-Knopf existiert
   im Web bereits (Einstellungen → Privatsphäre).
4. **Google/Apple-Login**: im Web als „bald“ markiert. Kommt Google,
   muss Apple mitkommen.
5. **Mindestversion** iOS 17 oder iOS 26.
6. **Rechtstexte** (`legal.js`, `OPERATOR`/`PROCESSORS`) vor dem
   Release vervollständigen. Apple verlangt eine Datenschutz-URL.
