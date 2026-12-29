# 06a: Screens der App (ohne Turnier und Bibel)

Diese Datei beschreibt jeden Screen von RITMO außerhalb des Turnierbereichs
und der Bibel, Screen für Screen. Leser ist Claude Code in Xcode, ohne den
Web-Code. Wo es auf die Feinheit ankommt, steht die Quelle als
`src/App.jsx:zeile` dabei (Stand des Commits dieser Doku).

- Turnierbereich (Hub, Assistent, Konfigurator, laufendes Turnier, Endstand,
  Beitreten, Lobby, Teilnehmeransicht, Bildschirm-Anzeige):
  **[06b-screens-turnier.md](06b-screens-turnier.md)**.
- Bibel (Regelwerk, Journey, Spielstile, Simulator, Taktik-Board, App-FAQ):
  **[08-inhalte-und-bibel.md](08-inhalte-und-bibel.md)**.
- Tokens, Schriften, Glas, Bewegung: **[05-design-system.md](05-design-system.md)**.
- Bausteine (`ScreenHeader`, `MatchBar`, `TabBar`, `GlassOrb`, `LbRow` …):
  **[07-komponenten.md](07-komponenten.md)**.
- Datenfelder und alle `ritmo_*`-Schlüssel: **[02-datenmodell.md](02-datenmodell.md)**.

**Kennzeichnung** in dieser Datei:

| Marke | Bedeutung |
|---|---|
| **[ECHT]** | funktioniert, Daten werden gelesen/geschrieben |
| **[MOCK]** | sichtbar, aber ohne Funktion (Platzhalter, feste Beispieldaten, „bald“) |
| **[VERWAIST]** | Route existiert im Code, aber kein Weg in der App führt hin |
| **[VERSTECKT]** | Funktion vollständig, Einstieg per Schalter ausgeblendet |

Alle Texte in Anführungszeichen sind **wörtliche Copy** und bleiben deutsch
(in `Localizable.xcstrings` übernehmen). Typografische Zeichen (`—`, `·`, `›`,
`‹`, `…`, `„“`) gehören zur Copy.

---

## 0. Navigationskarte

Das Web hat keinen Router: `App()` (src/App.jsx:23157 ff.) hält einen String
`scr`, und jeder Screen ist ein Block `{scr==='x' && <Screen/>}`. Navigation =
`setScr(name)` bzw. `nav(name)`. Dazu kommen drei URL-Parameter.

```mermaid
flowchart TD
  %% Einstieg
  URL_D["?display=PIN"] --> DISPLAY["TournamentDisplay (06b)"]
  START((App-Start)) --> SPLASH[splash]
  URL_V["?verified=1"] -.-> VERIFIED[VerifiedLanding Overlay]
  URL_J["?join=PIN"] -.merkt PIN.-> SPLASH
  PAUSE{{APP_PAUSED}} -.true.-> BETAPAUSE[BetaPause]

  SPLASH -->|join-PIN| REMOTE
  SPLASH -->|nicht eingeloggt| BETA[beta-landing]
  SPLASH -->|nicht onboarded| WELCOME[welcome]
  SPLASH -->|sonst| HOME

  BETA --> LOGIN[login]
  BETA --> REGISTER[register]
  LOGIN <--> REGISTER
  REGISTER --> VERIFY[verify-email]
  VERIFY --> LOGIN
  VERIFY --> REGISTER
  VERIFY -->|bestätigt| WELCOME
  LOGIN -->|Auth ok| WELCOME
  LOGIN -->|Auth ok + onboarded| HOME
  RECOVERY[password-recovery] --> HOME
  VERIFIED --> LOGIN
  VERIFIED --> HOME
  WELCOME --> HOME

  %% Tabs
  subgraph TABS[Tab-Leiste]
    HOME[home]
    PROFILE[profile]
    LIVE[live]
    BIBEL[ritmo-bibel]
    SEARCH[search-hub]
  end

  HOME --> SINGLE[single-setup] --> MATCH[match]
  HOME --> THUB[tournament-hub]
  HOME --> POST[ritmopost]
  HOME --> SETTINGS[settings]
  HOME -->|Profil vervollständigen| WELCOME
  HOME -->|Deine Spiele| MATCH
  HOME -->|Deine Spiele| TPLAY
  HOME -->|Alle in Live| LIVE

  PROFILE --> PDNA[profile-dna] --> PRDNA[profile-ritmodna]
  PDNA -->|Test wiederholen| WELCOME
  PROFILE --> PHIST[profile-history]
  PROFILE --> PABOUT[profile-about]
  PABOUT --> PEDIT[profile-edit]
  PABOUT --> PREFS[match-prefs]
  PABOUT -->|Onboarding wiederholen| WELCOME

  SETTINGS --> S1[settings-steuerung]
  SETTINGS --> S2[settings-anpassung]
  SETTINGS --> S3[settings-privatsphaere] --> S7[settings-konto]
  SETTINGS --> S4[settings-benachrichtigungen]
  SETTINGS --> S5[settings-sicherheit]
  SETTINGS --> S6[settings-rechtliches]
  SETTINGS -->|Abmelden| LOGIN
  S7 -->|gelöscht: Reload| SPLASH

  LIVE --> MATCH
  LIVE --> TPLAY
  LIVE --> TLB
  LIVE --> TSETUP
  LIVE --> REMOTE
  LIVE --> SINGLE

  %% Turnier (06b)
  subgraph TURNIER[Turnierbereich, siehe 06b]
    THUB --> TSETUP[tournament-setup]
    THUB --> REMOTE[remote = JoinTournament]
    THUB -.versteckt.-> CUP[dnacup]
    TSETUP --> LOBBY[online-lobby] --> TPLAY
    TSETUP --> TPLAY[tournament-play]
    TPLAY --> TLB[tournament-leaderboard]
    TPLAY --> TSETUP
    TLB --> TPLAY
  end

  %% Bibel (08)
  subgraph BIBELB[Bibel, siehe 08]
    BIBEL --> RULES[rules → rules-overview / rules-*]
    BIBEL --> JOURNEY[journey → journey-overview / journey-*]
    JOURNEY --> JSTILE[journey-spielstile / journey-spielstil-*] --> SIM[style-sim]
    BIBEL --> FAQ[app-faq]
    BIBEL -.TACTICS_ON=false.-> TACT[tactics]
  end

  %% verwaist
  subgraph ORPHAN[verwaist, ohne Einstieg]
    LIGA[liga]
    BOOK[booking-assist]
    NEWS[news]
    EVENTS[events]
    WRL[weltrangliste]
  end
```

### Routen-Tabelle

| Route `scr` | Screen | Bereich | Status |
|---|---|---|---|
| `splash` | `Splash` | Start | ECHT |
| `beta-landing` | `BetaLanding` | Auth | ECHT |
| `login` | `Login` | Auth | ECHT (Google/Apple MOCK) |
| `register` | `Register` | Auth | ECHT (Google/Apple MOCK) |
| `verify-email` | `EmailVerification` | Auth | ECHT |
| `password-recovery` | `PasswordRecovery` | Auth | ECHT |
| — (Overlay) | `VerifiedLanding` (`?verified=1`) | Auth | ECHT |
| — (Gate) | `BetaPause` (`APP_PAUSED`) | Start | ECHT, derzeit aus |
| `welcome` | `Welcome` (Onboarding) | Onboarding | ECHT |
| `home` | `Home` | Tab | ECHT |
| `profile` | `Profile` | Tab | ECHT |
| `live` | `Live` | Tab | ECHT |
| `search-hub` | `SearchHub` | Tab | MOCK (nur ein Satz) |
| `ritmo-bibel` | `RitmoBibel` | Tab | siehe 08 |
| `profile-dna` / `-history` / `-about` / `-edit` / `-ritmodna` | Profil-Unterseiten | Profil | ECHT |
| `match-prefs` | `MatchPrefs` | Profil | gespeichert ECHT, Wirkung MOCK |
| `ritmopost` | `RitmoPost` | Home | MOCK (leere Posteingänge) |
| `settings` + 7 Unterseiten | `Settings*` | Einstellungen | ECHT, einzelne Zeilen MOCK |
| `single-setup` | `SingleSetup` | Spielen | ECHT |
| `match` | `Match` | Spielen | ECHT |
| `tournament-hub`, `tournament-setup`, `tournament-play`, `tournament-leaderboard`, `online-lobby`, `remote` | Turnier | 06b | ECHT |
| `dnacup` | `DnaCupScreen` | Event | VERSTECKT (Hub-Karte `false&&`) |
| `liga` | `LigaScreen` | Club-Liga | VERWAIST |
| `booking-assist`, `news`, `events`, `weltrangliste` | `ComingSoon` | Teaser | VERWAIST + MOCK |
| `rules*`, `journey*`, `style-sim`, `app-faq`, `tactics` | Bibel | 08 | ECHT / `tactics` VERSTECKT |

**Für iOS:** Die verwaisten Routen (liga, booking-assist, news, events,
weltrangliste) **nicht** nachbauen, solange niemand einen Einstieg dafür
festlegt. `DiscoverSection`/`DISCOVER_CARDS` (src/App.jsx:4118, 4187), die
einmal auf events, booking-assist, rules und weltrangliste zeigten, ist
nirgends eingebunden. Die Liga und der DNA Cup sind am Ende dieser Datei
knapp beschrieben, damit ihre Existenz bekannt ist.

### SwiftUI-Grundgerüst (Vorschlag)

```swift
@main struct RitmoApp: App {
  @State var app = AppModel()          // ersetzt den Zustand von App()
  var body: some Scene { WindowGroup { RootView().environment(app) } }
}

struct RootView: View {
  @Environment(AppModel.self) var app
  var body: some View {
    switch app.phase {
    case .display(let pin): TournamentDisplayView(pin: pin)       // ?display=
    case .paused:           BetaPauseView()                         // APP_PAUSED
    case .splash:           SplashView()
    case .auth:             AuthFlow()        // NavigationStack: beta-landing → login/register → verify
    case .onboarding:       WelcomeFlow()     // fullScreenCover-artig, eigener Stack
    case .main:             MainTabs()        // TabView + je Tab ein NavigationStack
    }
  }
}
```

- `MainTabs` = eigene Tab-Leiste über einer `TabView` mit **ausgeblendeter
  System-Tab-Bar** (das Verhalten der Web-Leiste ist nachgebaut, siehe §2),
  oder ab iOS 26 die echte `TabView` mit `.tabBarMinimizeBehavior(.onScrollDown)`
  und `Tab(role: .search)` — das ist genau das Vorbild der Web-Leiste.
- Jeder Tab hat einen eigenen `NavigationStack` mit `NavigationPath`. Die
  Web-Unterseiten (Profil-Unterseiten, Einstellungen) werden `push`.
- **Ohne Tab-Leiste** (Vollbild-Arbeitsscreens): `single-setup`, `match`,
  der ganze Turnierbereich, `settings*`, `ritmopost`, Profil-Unterseiten,
  `match-prefs`. Im Web sind das eigene Screens, die `TabBar` nicht
  rendern, sondern unten die `MatchBar` (Home links, Aktionen rechts).
  Auf iOS: `push` im Stack des Tabs mit `.toolbar(.hidden, for: .tabBar)`
  und eigener Bodenleiste, **oder** `fullScreenCover` für `match` und
  `tournament-play` (dort soll kein Wisch-zurück versehentlich rausführen).
- Die Tabs bleiben gemountet (Web `KeepTab`): SwiftUI-`TabView` tut das
  von selbst — Scrollposition und Zustand bleiben, Einblende-Animation
  nur beim ersten Erscheinen.

---

## 1. Globale Muster, die jeder Screen benutzt

Nur die Kurzfassung; Maße und Begründungen in 05 und 07.

| Baustein | Quelle | Kurz |
|---|---|---|
| `PhotoBackdrop({dim})` | 2481 | fest stehendes Foto `assets/home-bg.jpg` (objectPosition 50 % 30 %), darüber Verlauf `rgba(0,0,0,.42)` 0 % → `.18` 34 % → `.28` 70 % → `.62` 100 %, optional eine Fläche `rgba(0,0,0,dim)`. |
| `PHOTO_ROOT` | — | `background:T.bg; isolation:isolate` am Screen-Rahmen. |
| `GLASS` | — | 6 % Weiß, Haarlinie 1 px `rgba(255,255,255,.22)`, Schatten `0 4px 16px rgba(0,0,0,.18), 0 8px 28px rgba(0,0,0,.14)`. Kein Blur. |
| `HEAD_SERIF` | — | Times, kursiv, 700, 40 px, Laufweite −0,6, Zeilenhöhe 1, Textschatten `0 2px 14px rgba(0,0,0,.45)`. |
| `ScreenHeader` | 2505 | Schriftzug (`ritmo-lettering.png`, 150 breit, Zeile ≥ 40) → Ressort (Centauri 11, orange, Laufweite 3, mt 18, links 13) → Titel `HEAD_SERIF` 38 (mt 9 mit Ressort, sonst 16) → orange Haarlinie 34 × 1 (Verlauf orange → transparent, mt 12) → Vorspann 15 px `T.t2` kursiv. Beginnt bei Safe-Area + 18. Texte auf 22 px Seitenrand. |
| `SectionRule` | 2563 | `HEAD_SERIF` 25 px, darunter volle Haarlinie `T.glassSep`, 30 davor / 16 danach. |
| `GlassCircle` | 4851 | runder Liquid-Glass-Knopf, Standard 54, Glyph weiß. |
| `MatchBar` | 2925 | Knopfleiste unten: Home-FAB links, rechts Kreise 48 (Glas), optional `center`. Unterseiten-Muster: Home links, „zurück“-Glyph rechts. |
| `FAB_BASE` | 2585 | absolut, bottom `calc(safe·0,3 − 1,5px)`, 54 × 54, rund. |
| `ResetModal` | 6797 | zentrierter Bestätigungsdialog; Standard-Copy „Zurücksetzen“ / „Dadurch werden die Sätze und Punkte zurückgesetzt.“ / „Spiel zurücksetzen?“ / „Nein“ / „Ja“ (rot). Alle Texte überschreibbar. |
| `buzz(n)` | — | Haptik (Web `navigator.vibrate(n)`). iOS: `UIImpactFeedbackGenerator` — n ≤ 6 `.light`/`.selection`, 8–12 `.medium`, ≥ 14 `.rigid`; Muster `[8,40,8]` = zwei kurze Ticks. |

**Seitenrand 22 px**, Karten-Innenabstand mindestens 16. Farben nur über
Tokens: `T.o` Marke/Weiter, `T.r` Abbruch, `T.blue` Nachsehen, `T.yellow`
Zurück (siehe 05).

**Schriften:** Centauri (`T.fontDisplay`) nur für kurze Ressort-Wörter, nie
Zahlen. Times (`T.fontSerif`) für Überschriften. Space Grotesk
(`T.fontSans`) für alles andere, Zahlen mit `.monospacedDigit()`.

---

## 2. Tab-Navigation

### 2.1 `TabBar` (src/App.jsx:2697)

**Zweck:** Wechsel zwischen den fünf Haupt-Tabs.

**Aufbau:**
- Glaskapsel, maxWidth 400, Höhe `NAV_H` = 62, Innenabstand 4, mit vier
  Tabs: „Home“, „Profil“, „Live“, „Bibel“. Glyph 24 px, Label 10 px / 600.
- Rechts daneben ein eigener Glaskreis 62 mit der Lupe (**Suche**) — die
  Such-Rolle wie unter iOS 26.
- Position: `BAR_BOTTOM` = `safe-area-bottom · 0,5 + 8`. Unter der Leiste
  `BarBlur` = sanftes Abdunkeln mit Maskenverlauf bis unter den
  Home-Indikator (kein Blur).
- Auswahl: helle Kapsel **hinter** dem Tab (`.liquid-pill`, 13 % Weiß, ohne
  Kante). Aktiver Tab: Glyph **und** Label orange (`T.o`), Glyph mit 1,75er
  Strich; andere weiß.

**Gesten:**
- Finger auflegen: die Pille wird zur Linse (scale 1,16, heller), folgt dem
  Finger über die Tabs, je Tab ein Haptik-Tick (`buzz(4)`); Loslassen
  wechselt mit Feder (`cubic-bezier(.3,1.32,.42,1)`, 520 ms) und `buzz(6)`.
- Tippen = dieselbe Geste ohne Ziehen.
- Beim Tab-Wechsel gleitet die Pille vom alten zum neuen Tab, auch über den
  Screenwechsel (`navPillBus`). Alle anderen Leisten setzen ihre Pille still
  unter ihren eigenen Tab zurück.
- Erneutes Tippen auf **Home**, wenn Home aktiv ist: rollt nach oben.

**Einklappen (`navStore`, 2655):** wie iOS 26 „minimize on scroll“, **kein
Timer**.
- Scroll im sichtbaren Tab nach unten (> 6 px am Stück, ab 64 px Abstand
  vom Anfang) → einklappen; nach oben (> 8 px) → aufklappen; unter 24 px →
  immer aufgeklappt; jeder Tab-Tipp klappt auf.
- Eingeklappt: links ein Kreis `NAV_MINI` = 52 mit dem Glyph des
  **aktiven** Tabs in Orange (Bedienhilfe „Navigation ausklappen“), rechts
  weiter der Suchkreis.
- Zusammenziehen 0,28 s ohne Anlauf, Aufgehen 0,46 s mit kaum sichtbarer
  Feder, beides zur linken Kante hin.

**Routing (`handleTab` in `App()`):** home → `home`, profil → `profile`,
suche → `search-hub`, live → `live`, bibel → `ritmo-bibel`.

**`nav()`-Sonderfälle (App):**
- `nav('rules')`: wenn `ritmo_rules_read` gesetzt → direkt `rules-overview`
  (Landing überspringen).
- `nav('journey')`: wenn `ritmo_journey_read` gesetzt → `journey-overview`.
- `goHome()` = `scr='home'` **und** `activeTab='home'`.

**SwiftUI:** ab iOS 26 die System-`TabView` mit vier `Tab` + `Tab(role:
.search)`, `.tabBarMinimizeBehavior(.onScrollDown)`, Akzentfarbe orange.
Für iOS 17–25 eine eigene `TabBarView` im `safeAreaInset(edge:.bottom)` mit
`matchedGeometryEffect` für die Pille und `DragGesture(minimumDistance:0)`
für die Linse. Einklappen per `onScrollGeometryChange` (iOS 18) bzw.
`PreferenceKey` mit Scroll-Offset.

### 2.2 Tabs bleiben stehen (`KeepTab`, 2612)

Home, Profil, Live, Suche, Bibel werden nach dem ersten Besuch nicht
abgebaut, nur unsichtbar geschaltet. Beim Abmelden fallen alle weg. Auf iOS
leistet `TabView` das von selbst. **Folge:** ein teurer Timer in einem Tab
läuft weiter, wenn der Tab unsichtbar ist — in SwiftUI `onAppear`/
`onDisappear` bzw. `scenePhase` nutzen.

---

## 3. Globale Overlays

### 3.1 Undo-Toast (in `App()`, ca. src/App.jsx:24190)

**Zweck:** 5 Sekunden „Rückgängig“ nach jedem Löschen.
- Ausgelöst über `offerUndo(label, restore)`. Labels:
  „Match gelöscht“, „Entwurf in den Papierkorb“, „Turnier in den
  Papierkorb“, „Papierkorb geleert“, „Spiele & Turniere in den Papierkorb“.
- Lage: fest, horizontal mittig, bottom `safe + 86`, zIndex 60,
  maxWidth `100vw − 44`. Glas der Leiste (`glass-bar`), Radius 16,
  Innenabstand 11 / 12 / 13 / 16, fährt von unten ein (`slide-up`).
- Inhalt: Label 13,5 px / 600 weiß; Knopf „Rückgängig“ orange, schwarze
  Schrift 12,5 / 800, Radius 10. Unten ein 2,5 px hoher oranger Balken, der
  in 5 s auf 0 schrumpft (`undoShrink`).
- Ein neuer Toast ersetzt den alten (eigener `key`).

**SwiftUI:** `overlay(alignment:.bottom)` am Root mit
`.transition(.move(edge:.bottom))`, `Task.sleep(5s)` zum Ausblenden,
`ProgressView`-artiger Balken per `withAnimation(.linear(duration:5))`.

### 3.2 Was ist neu (`WhatsNewSheet`, 4613; Daten `src/whatsNew.js`, `content/whatsnew.json`)

**Zweck:** nach einem Update einmal die Neuerungen zeigen.
- Gezeigt **nur auf `home`**, wenn `unseenRelease(ritmo_whatsnew)` eine
  Ausgabe liefert. Beim allerersten Start (kein Profil) werden alle
  Ausgaben still abgehakt.
- Vollbild über allem (Portal, zIndex 350, Grund `T.bg`).
- Kopf: Ressort (`release.kicker`, Standard „Neu in RITMO“), Titel 26 / 800,
  ×-Knopf 34.
- Folien waagerecht mit Einrasten: Bild maxWidth 340, Seitenverhältnis aus
  `slide.ratio` (z. B. `'366 / 248'`), Radius 18; darauf `spots` als 28er
  orange Ringe mit Label (Prozent-Positionen auf dem Bild). Folientitel
  20 / 800, Text 14 px.
- Punkte (aktiver 18 breit). Knopf „Weiter“, auf der letzten Folie
  „Los geht’s“.
- `×` und Ende tragen die `id` in `ritmo_whatsnew` ein.

**SwiftUI:** `fullScreenCover` vom Home-Tab, darin `TabView` mit
`.tabViewStyle(.page)`; Spots als `overlay` mit `GeometryReader`. Bilder
aus `public/assets/whatsnew/`.

### 3.3 Hinweis beim ersten Start (`WelcomeNotice`, 415)

- Erscheint, solange `ritmo_welcome_seen` fehlt (nicht über `VerifiedLanding`).
- Abdunkler `rgba(0,0,0,.65)` mit Blur 6. Karte maxWidth 380, Radius 20,
  Innenabstand 28 / 24 / 22, oben `AuthMark` (Schriftzug).
- Text 13 px zentriert: „Die App ist aktuell in Entwicklung und entwickelt
  sich stets weiter. Gib uns gerne Feedback, falls etwas nicht wie erwartet
  funktioniert. It's all about Padel!“ Darunter in Orange / 700:
  „Dein RITMO-Team <3“.
- Knopf „OK“ (orange Pille, 15 / 800) setzt `ritmo_welcome_seen=true`.

**SwiftUI:** `.sheet` mit `.presentationDetents([.medium])` oder eigener
zentrierter Dialog; `@AppStorage("ritmo_welcome_seen")`.

### 3.4 Tastatur: Feld rollt mit (in `App()`, ca. 23560)

- Bei `focusin` (nach 320 ms; ohne `visualViewport` 180 ms) und
  `visualViewport.resize` (nach 60 ms) wird der nächste scrollende Vorfahr
  so gerollt, dass das Feld mit 26 px Rand im **sichtbaren** Bereich steht;
  nur bewegen ab |Δ| ≥ 6 px; weich, bei reduzierter Bewegung sofort.

**SwiftUI:** fast geschenkt — `ScrollView` weicht der Tastatur aus. Für
lange Formulare `ScrollViewReader` + `@FocusState`: bei Fokuswechsel
`proxy.scrollTo(field, anchor: .center)` **nur**, wenn das Feld außerhalb
des sichtbaren Bands liegt. Nie global animiert scrollen.

### 3.5 Start-Vorhang Turnier, Konfetti

`TournamentStartSplash` und `ConfettiBurst` gehören zum Turnier → 06b.

---

## 4. Start und Konto

### 4.1 Splash (`Splash`, src/App.jsx:314) — [ECHT]

**Zweck:** Intro-Video mit Ladebalken, während die App startet.

**Einstieg:** jeder Kaltstart (außer `?display=`). **Ausgänge**
(`onDone` in App, ca. 23879): `?join=`-PIN vorhanden → `remote`; nicht
eingeloggt (`ritmo_logged_in`) → `beta-landing`; nicht onboarded
(`ritmo_onboarded`) → `welcome`; sonst `home`.

**Layout:**
- Vollflächig das Video `assets/splash-intro.mp4` (8,4 s, 720p, stumm,
  `playsInline`, cover) mit Poster `splash-intro-poster.jpg`; darüber
  Verlauf `rgba(0,0,0,.25)` → `.12` bei 40 % → `.45`.
- Mit „Skip Intro“ (`ritmo_skip_intro=true`): statt Video das Foto der
  Startseite (`PhotoBackdrop dim .35`), Video wird nicht geladen.
- Mitte: Schriftzug, Breite `lw = min(58vw, 250)`, mit Schlagschatten;
  darunter (Abstand 30) der Netz-Ladebalken `LoadBar` mit `dur` =
  `SPL_MS` (8400 ms) bzw. `SPL_MS_SKIP` (700 ms), Breite `lw`, Bedienhilfe
  „RITMO wird geladen“.
- Unten mittig (bottom safe + 28) Glaspille „Skip Intro“ mit Kreis 22, darin
  ein oranger Haken, wenn aktiv; 12,5 / 700. Tipp schaltet
  `ritmo_skip_intro` um, `buzz(8)` — wirkt beim **nächsten** Start.

**Ablauf/Zustände:**
- Ende bei Video-`ended`. Harte Obergrenze `ms + 1600` (mit Skip `+150`).
- Spielt das Video nach 1,5 s nicht (Stromsparmodus, Codec, offline),
  endet der Splash 0,9 s später.
- Tippen irgendwo beendet sofort.
- Während des Splash: Hintergrund und `theme-color` schwarz.
- Abmelden setzt `ritmo_skip_intro=false` (danach wieder volles Intro).

**SwiftUI:** `AVPlayerLayer` in `UIViewRepresentable` (stumm, kein
Wiedergabe-Steuerungs-UI), `.ignoresSafeArea()`, Statusleiste hell.
Ladebalken = `NetLoadBar(progress:)` aus 07. Alternativ ganz auf
`LaunchScreen` + kurzen Übergang reduzieren, aber die Skip-Logik behalten.

### 4.2 BetaPause (`BetaPause`, 202) — [ECHT, derzeit aus]

Nur aktiv, wenn `APP_PAUSED=true` (src/App.jsx:200, derzeit `false`).
Dann zeigt die App nach dem Splash **nur** diese Seite.
- Foto `dim .35`, Schriftzug 190 mit Schatten.
- „Beta-Programm“ (Centauri 12, orange, Laufweite 3, mt 34), „Danke!“
  (`HEAD_SERIF` 46), orange Haarlinie 34.
- Zwei kursive Absätze 16 px:
  „Danke an alle, die beim RITMO Beta-Programm dabei waren – für jedes
  Match, jedes Turnier und für euer Feedback. Ihr habt RITMO mitgebaut.“ /
  „Die App wird gerade weiterentwickelt und befindet sich auf dem Weg in
  ihre nächste Phase. Bis dahin ist sie pausiert.“
- Abschluss „Dein RITMO Team“ (Times 21 / 700).

**iOS:** als Remote-Config-Schalter (z. B. Zeile in Supabase) denkbar; die
lokalen Daten bleiben unberührt.

### 4.3 Beta-Landing (`BetaLanding`, 244) — [ECHT]

**Einstieg:** Splash ohne Login. **Ausgänge:** „Registrieren“ → `register`,
„Anmelden“ → `login`.
- Foto `dim .2`. `AuthMark` (Schriftzug) 220 breit.
- „Coming Soon“ (Centauri 12, orange, mt 40).
- Titel (`AUTH_H`, Centauri 22): „Bald im App Store und bei Google Play.“
- Zwei weiße Zeichen nebeneinander, je 34, Abstand 18: `PlayStoreGlyph`,
  `AppStoreLine` — reine Ankündigung, **kein Knopf**.
- Unten: „Du hast einen Beta-Zugang? Dann teste schon jetzt.“ (15 px,
  `T.t2`), darunter Knöpfe maxWidth 360, Abstand 10: „Registrieren“
  (weiße Pille `AUTH_BTN`) und „Anmelden“ (Konturpille `AUTH_ALT`).

**iOS:** In der App-Store-Fassung ist der Satz „Bald im App Store“ sinnlos —
ersetzen durch eine echte Willkommensseite (gleicher Aufbau, Copy mit dem
Team abstimmen). Das Beta-Key-Gate bleibt, solange der Server es verlangt.

### 4.4 Gemeinsame Bausteine der Anmeldeseiten (529–582)

„Wie bei ChatGPT“: schlichter Grund `T.bg` (kein Foto), kein Kursiv.

| Name | Maße |
|---|---|
| `AUTH_SCREEN` | Grund `T.bg`, scrollt, Innenabstand oben `safe + 40`, seitlich 22 |
| `AUTH_BOX` | maxWidth 380, mittig |
| `AuthMark` | Schriftzug, Standard 176 breit, ohne Schatten |
| `AUTH_H` | Centauri 22, Laufweite +0,02 em, Wortabstand +0,12 em, zentriert |
| `AUTH_IN` | Pille, Haarlinie `T.glassLine`, Innenabstand 16 / 22, 16 px; **Platzhalter statt Label**; Fokus = orange Kontur |
| `AUTH_BTN` | weiße Pille, Innenabstand 16, schwarz 16 / 500 — Hauptweg |
| `AUTH_ALT` | Konturpille, Innenabstand 15 / 22 |
| `AuthOr` | „ODER“ 12 px `T.t3` Laufweite 1 zwischen zwei Linien, Rand 22 |
| `AuthSoon` | Konturpille, deaktiviert, Text `T.t2`, rechts „bald“ 11 px — **[MOCK]** |
| `AuthLink` | orange 14 / 500 |
| Fehlerbox | Grund `rgba(232,69,69,.12)`, Rand `.4`, Radius 16, Text `#FF6B6B` 12–13 px |

**SwiftUI:** ein `AuthField`-Stil (`TextFieldStyle`) und zwei
`ButtonStyle` (`AuthPrimary`, `AuthOutline`). Alle Auth-Screens in einem
`NavigationStack` (`AuthFlow`), Zurück per Stack.

### 4.5 Login (`Login`, 583) — [ECHT]

**Einstieg:** `beta-landing`, `register` („Anmelden“), `verify-email`
(„Zum Login“), `VerifiedLanding` ohne Session, Abmelden.
**Ausgänge:** Erfolg → Auth-Listener (`enter()`): onboarded → `home`, sonst
`welcome`; „Registrieren“ → `register`.

**Layout (oben → unten):**
1. `AuthMark` 120.
2. „Willkommen zurück“ (`AUTH_H`), „Schön, dass du wieder da bist.“
   (15 px `T.t2`).
3. Feld „E-Mail-Adresse“ (E-Mail-Tastatur), Feld „Passwort“ (sicher). Enter
   im Passwortfeld meldet an.
4. Knopf: „Weiter“; beschäftigt „…“; gesperrt als Kontur „Gesperrt, {Zeit}“.
5. Fehlerbox (siehe unten), mit Schüttel-Animation 0,42 s.
6. Link „Passwort vergessen?“ klappt eine Box auf (Radius 24): „Wir
   schicken dir einen Link zum Zurücksetzen.“, E-Mail-Feld, Knopf
   „Reset-Mail anfordern“ / beschäftigt „Sende…“; Erfolg in `T.g`:
   „✓ Reset-Mail gesendet — prüfe dein Postfach.“ (`auth.requestPasswordReset`).
7. „Noch kein Account?“ + Link „Registrieren“.
8. `AuthOr`, dann „Weiter mit Google“ und „Weiter mit Apple“ als
   `AuthSoon` — **[MOCK]**.

**Drosselung** (`ritmo_login_throttle` = `{fails, lockUntil}`): ab dem
3. Fehlversuch Sperre 1 → 3 → 10 → 30 min. Restzeit `fmtLockRemain`:
„m:ss min“ bzw. „Ns“. Texte: „Zu viele Versuche — gesperrt für X.“ (beim
Versuch während Sperre), „Zu viele Fehlversuche — gesperrt für X.“ (wenn
dieser Fehlversuch sperrt), sonst „{Fehlertext}, noch N Versuch(e)“.

**Validierung** (src/auth.js): E-Mail-Regex, Passwort vorhanden. Fehler von
Supabase werden übersetzt (siehe 04).

**Dev-Bypass:** Benutzer `ritmo` / Passwort `padelhaus` → synthetischer
Testnutzer ohne Supabase, onboarded, → `home`. Marker `ritmo_dev_user` nur
im Dev-Build. **iOS:** nur unter `#if DEBUG`.

**Offline:** Anmelden scheitert mit Netzfehler in der Fehlerbox; die App
selbst (wenn schon eingeloggt) läuft offline weiter.

**SwiftUI:** `Form`-loses `VStack` in `ScrollView`, `@FocusState`
(`.submitLabel(.go)`), Sign in with Apple später echt über
`SignInWithAppleButton` + Supabase `signInWithIdToken` (Pflicht im App
Store, sobald Google angeboten wird).

### 4.6 Registrieren (`Register`, 755) — [ECHT]

Zwei Schritte in einem Screen.

**Schritt „key“ (Beta-Zugang):**
- Titel „Beta-Zugang“; Text „Die App ist aktuell in einer geschlossenen
  Beta. Mit deinem Beta-Key kannst du dich registrieren.“
- Feld „Beta-Key (RITMO-XXXX-XXXX)“, Großbuchstaben, Laufweite 1.
- Knopf „Beta-Key prüfen“ → `checkBetaKey` (db.js, Supabase RPC).
- Fehler: „Bitte Beta-Key eingeben“, „Beta-Key ungültig oder bereits
  eingelöst“, „Beta-Key konnte nicht geprüft werden“.
- Hinweis 11 px: „Du hast noch keinen Beta-Key? Schreib uns an
  hallo@ritmopadel.app.“
- „Schon einen Account?“ + Link „Anmelden“.

**Schritt „form“ (Konto):**
- Titel „Account erstellen“, „Beta-Key bestätigt — leg jetzt dein Konto an.“
- Quittung als Pille: „BETA-KEY BESTÄTIGT“ (9 px), der Key in Monospace,
  Link „Ändern“ (zurück zu Schritt key).
- „Weiter mit Google“ / „Weiter mit Apple“ (`AuthSoon`, **[MOCK]**), `AuthOr`.
- Felder: „E-Mail-Adresse“; Telefon = Vorwahl-Auswahl (DE +49
  Deutschland, AT +43 Österreich, CH +41 Schweiz, mit Flaggen) + Feld
  „Telefonnummer“; „Passwort (mind. 10 Zeichen, 1 Ziffer)“;
  „Passwort bestätigen“.
- Fehler: „Passwörter stimmen nicht überein“; „Bitte gültige Telefonnummer
  eingeben.“ (6–14 Ziffern, ohne führende 0); „Beta-Key wurde inzwischen
  anderweitig eingelöst — bitte neuen Key eingeben.“ (springt zurück zu key).
- Ablauf: `checkBetaKey` erneut → `auth.signUpWithEmail(email, pw,
  fullPhone)` → `redeemBetaKey` (Fehler dort nicht fatal) →
  Bestätigung nötig → `verify-email` (E-Mail in `ritmo_pending_email`);
  sonst `welcome`.

**SwiftUI:** ein View mit `enum Step { case key, form }` und
`.transition(.push(from: .trailing))`. Vorwahl als `Menu`/`Picker`.

### 4.7 E-Mail bestätigen (`EmailVerification`, 1066) — [ECHT]

**Einstieg:** nach Registrierung. **Ausgänge:** bestätigt → nach 1,4 s
`onVerified` (→ `welcome`); „Zum Login“ → `login`; „Falsche E-Mail?“ →
`register`.

**Wartend:**
- Mail-Glyph in Kreis 88 (Grund `T.oSoft`), Titel „Bestätige deine E-Mail“.
- „Wir haben einen Link geschickt an“ + E-Mail orange / 700.
- „Tippe darauf — dieser Screen merkt es und macht von allein weiter.“
- Pille mit pulsierendem Punkt: „Warte auf Bestätigung“.
- Webmail-Knopf je Domain (`WEBMAIL`): „Gmail öffnen“, „GMX öffnen“,
  „WEB.DE öffnen“, „Outlook öffnen“, „Yahoo Mail öffnen“, „iCloud Mail
  öffnen“, „T-Online öffnen“, „Posteo öffnen“, „mailbox.org öffnen“ —
  jeweils mit „ →“. Unbekannte Domain: kein Knopf.
- Erneut senden: „E-Mail erneut senden“ → danach 60 s Sperre „Erneut
  senden in N s“ → „Nochmal senden“; Erfolg „✓ Neue Mail unterwegs“.
- „Nichts angekommen? Schau im Spam-Ordner nach — Bestätigungsmails landen
  dort gern.“
- Links „Zum Login“ · „Falsche E-Mail?“.

**Bestätigt:** grüner Kreis 88 mit Haken, „E-Mail bestätigt“, „Wir richten
dein Konto ein …“.

**Erkennung:** alle 3 s `getSession()` plus Auth-Listener.

**iOS:** Statt Webmail-Knöpfen `openURL("message://")` (Mail-App) und
ggf. die Domain-Liste behalten. Der Bestätigungslink muss als **Universal
Link** in die App führen (siehe 04), sonst landet er im Browser.

### 4.8 Passwort neu setzen (`PasswordRecovery`, 1248) — [ECHT]

**Einstieg:** Auth-Ereignis `PASSWORD_RECOVERY` (Link aus der Reset-Mail).
- „Neues Passwort setzen“, „Wähle ein neues Passwort für dein RITMO-Konto.“
- „Neues Passwort (mind. 10 Zeichen, 1 Ziffer)“, „Passwort bestätigen“.
- Knopf „Passwort speichern“ (`auth.updatePassword`); Fehler „Passwort
  konnte nicht gesetzt werden“; Erfolg → eingeloggt → `home`/`welcome`.

### 4.9 Verified-Landing (`VerifiedLanding`, 1323) — [ECHT]

**Einstieg:** URL `?verified=1` (Bestätigungslink im Browser). Overlay,
zIndex 900, über allem.
- Grüner Kreis 96 mit Haken, `AuthMark`, „Deine E-Mail ist bestätigt.“
- Ohne Session: „Melde dich jetzt an — dein Konto ist freigeschaltet.“,
  Knopf „Zum Login →“ → `login`.
- Mit Session: „Willkommen bei RITMO. Es kann losgehen.“, Knopf
  „Los geht's →“ → `enter({fromSplash:true})`.
- Solange die Session geprüft wird: Knopf deaktiviert.
- Entfernt `?verified` aus der URL.

**iOS:** entspricht dem Öffnen per Universal Link `…/?verified=1` →
`onOpenURL` → Session prüfen → dieser Screen als `fullScreenCover`.

### 4.10 Auth-Listener und Abmelden (Logik in `App()`)

- `enter()`: lädt Profil aus der DB (`dbLoadProfile`), `onboarded` =
  `dbProfile.onboarded`, ersatzweise vorhandener `styleType`/Level.
  Geroutet wird nur, wenn der Nutzer gerade auf einem Auth-/Start-Screen
  steht (login, register, verify-email, beta-landing, welcome, home oder
  splash mit `fromSplash`).
- Kaltstart ohne Session: ausloggen **nur online, nur ohne Fehler, nur ohne
  Dev-Marker** (Begründung in CLAUDE.md „Konto löschen“).
- `SIGNED_OUT` → `loggedIn=false`.
- Abmelden (Einstellungen): `auth.signOut()`, `ritmo_skip_intro=false`,
  → `login`. Lokale Turniere bleiben.
- Profil-Sync: Profiländerungen gehen nach 800 ms gebündelt an die DB
  (`dbSaveProfile`). Jede Level-Änderung schreibt `ritmo_level_log`.

---

## 5. Onboarding (`Welcome`, src/App.jsx:2179) — [ECHT]

**Zweck:** Name, Level und Spielstil in vier Kapiteln.

**Einstieg:** nach Registrierung/erstem Login (nicht onboarded); Home-Karte
„Profil vervollständigen“; Profil „Onboarding wiederholen“; RITMO DNA
„Spielstil bestimmen“ / „Spielstil-Test wiederholen“ (setzen `onboarded`
auf false und öffnen `welcome`).
**Ausgang:** `onComplete` → `ritmo_onboarded=true`, `profile.onboarded`, →
`home`. „Überspringen“ (nur wenn `skippable`) → ebenso.

**Rahmen (alle Kapitel):**
- Foto `dim .45`.
- Kopf: „Einrichten“ (Centauri 12, orange), „Schritt n von 4“ (12,5 px,
  Space Grotesk), rechts Glaspille „Überspringen“ (Höhe 36).
- Vier Segmente (Höhe 3, Abstand 5), erledigte orange.
- Kapitel-Titel `HEAD_SERIF` 34, Standfirst kursiv 14,5 px.
- Fußleiste: „‹ Zurück“ (flex 1, Höhe 54, gelber Rand, `T.yellow`) und
  „{CTA} ›“ (flex 2, orange, schwarze Schrift; deaktiviert `T.glassHi` /
  `T.t3`). Im ersten Kapitel kein Zurück.
- Optionen: Glas; gewählt orange Kontur + Schein + Radio-Punkt (`obOpt`,
  `ObRadio` 18 px). Felder `OB_INP` (Höhe 52, Radius 16). Zwischenzeilen
  `obLabel()`.

**Kapitel 1 — welcome** (`ChapterWelcome`, 1404)
- Titel „Willkommen!“ bzw. „Willkommen zurück, {name}!“; Standfirst „Schön
  dass du da bist — wir starten kurz mit dem Setup.“
- `AuthMark` 210, „Lass uns RITMO kurz für dich einrichten — dauert keine
  Minute.“, Glasbox mit orangem linkem Rand: „Du kannst das Onboarding auch
  später in deinem Profil nachholen. Keine Sorge.“
- CTA „Los geht's“.

**Kapitel 2 — name** (`ChapterName`, 1423)
- Titel „Wie heißt du?“, Standfirst „Damit dich Mitspieler:innen am Court
  erkennen.“
- Label „Name oder Spitzname“, Platzhalter „z.B. Alex“, Hilfe „Wird beim
  Match-Setup voreingetragen und in Turnieren angezeigt.“ Enter = weiter.
- Weiter nur mit nicht-leerem Namen. Schreibt `profile.name`.

**Kapitel 3 — playtomic** (`ChapterPlaytomic`, 1465)
- Titel „Dein Spielniveau“, Standfirst „Falls du Playtomic spielst — trag
  dein Level ein. Sonst schätzen wir es.“
- Pillen „Habe Playtomic-Level“ / „RITMO-Level schätzen“.
- Playtomic: Stepper ±0,01, Zahl 48 px orange, „Skala 0.00 – 7.00“,
  darunter `getLevelLabel(level)` → `profile.playtomicLevel`.
- Schätzen: kursiv „Beantworte 6 kurze Fragen — wir schätzen dein
  RITMO-Level. Je mehr du angibst, desto genauer.“
  1. „Wie lange spielst du schon Padel?“ — „Weniger als 6 Monate“,
     „6–12 Monate“, „1–2 Jahre“, „2–5 Jahre“, „5+ Jahre“ (`yearsPlaying`:
     lt6m, 6-12m, 1-2y, 2-5y, 5y+)
  2. „Wie oft spielst du pro Woche?“ — „Selten (weniger als 1×)“,
     „1× pro Woche“, „2× pro Woche“, „3× oder mehr“ (`frequencyPerWeek`:
     rare, 1x, 2x, 3x+)
  3. „Spielst du Turniere?“ — „Nie“, „Gelegentlich“, „Regelmäßig“
     (`playsTournaments`: never, occasional, regular)
  4. nur wenn nicht „Nie“: „Wie viele Turniere hast du bisher gespielt?“ —
     „1–3 Turniere“, „4–10 Turniere“, „Mehr als 10“ (`tournamentCount`)
  5. „Wettbewerbsfähige Matches gespielt?“ (Zahl, „z.B. 45“, `matchesPlayed`)
  6. „Davon Siege?“ (Zahl, `winsCount`), darunter „Siegquote: X%“
- Live-Karte „Dein Level“: Zahl 46 orange (`estimateLevel(profile)`,
  src/levels.js), Label, rechts „Geschätzt — im Profil anpassbar“ →
  `profile.estimatedLevel`.

**Kapitel 4 — playstyle** (`ChapterPlaystyle`, 2079)
- Titel „Dein Spielstil“, Standfirst „Hilft uns, dich besser kennenzulernen
  und passende Mitspieler:innen vorzuschlagen.“
- „Padel Personality Quiz“, „4 kurze Fragen — dein Spieltyp wird
  automatisch erkannt.“ Fragen/Antworten aus `PADEL_QUIZ`
  (`content/quiz.json`, Details in 08). Antworten a–g = chico, toro,
  individuoso, muro, fantasma, motor, hysterica. Die gewählte Antwort trägt
  die **Akzentfarbe des Stils** statt Orange.
- Ergebnis (`computeStyles` → `styleType`, `styleType2`,
  `quizAnswers {q1..q4}`): Karte in Stilfarbe mit Name, Untertitel, Leitspruch.
- „Welche Hand?“: „Rechtshänder“ / „Linkshänder“ (`handPreference`).
- „Lieblings-Position am Court“: „Ad-Seite (links)“, „Deuce-Seite
  (rechts)“, „Beides geht“ (`courtSide`).
- „Stärkster Schlag“: „Smash / Remate“, „Volea“, „Bandeja“, „Víbora“,
  „Drive“, „Globo (Lob)“ (`strongestShot`).
- CTA „Fertig“; aktiv nur mit Hand **und** Stil.

**Randfälle:** Wiederholen überschreibt nur, was neu beantwortet wird;
Name ist vorbelegt. Level aus Playtomic hat Vorrang vor der Schätzung
(`profileLevel = playtomic ?? estimated ?? estimateLevel(profile)`).

**SwiftUI:** `WelcomeFlow` als `fullScreenCover`, `@State var chapter: Int`,
Inhalt per `switch` mit `.transition(.asymmetric(insertion:.move(edge:
.trailing), removal:.move(edge:.leading)))`; Fußleiste im
`safeAreaInset(edge:.bottom)`. Kein Wisch-zurück (Zurück-Knopf genügt).

---

## 6. Home (`Home`, src/App.jsx:4920) — [ECHT]

**Zweck:** Startseite: spielen, kommende Events, die eigenen Spiele.

**Einstieg:** Tab „Home“, `goHome()` von überall. **Ausgänge:** siehe unten.

**Layout:**
- `PhotoBackdrop` (Foto fest), Inhalt ab `safe + 108`, Seitenrand 20.
- **Feste Kopfleiste** (Höhe 76): links Schriftzug `ritmo-lettering.png`
  196 breit, rechts zwei `GlassCircle` 44: Glocke → `ritmopost`, Menü
  (drei Striche) → `settings`. Beim Scrollen bekommt die Leiste Milchglas.
- Ohne Onboarding: Glaskarte „Profil vervollständigen“ / „Vier Fragen —
  dann kennt RITMO deinen Spielstil.“ → `welcome`.
- **„Spielen.“** (`HEAD_SERIF`), dahinter `HomeDeco` (Punktmuster, 30 %
  Weiß). Zwei `GlassCircle` 56 nebeneinander (Abstand 30) mit
  Beschriftung darunter (Times 22): „Match“ → `single-setup`, „Turnier“ →
  `tournament-hub`.
- **„Events“** (mt 54) mit Deko: bis zu drei `HomeEventCard` (4869) aus
  `upcomingEvents()` (`src/events.js`, `content/events.json`; derzeit ein
  Termin: 24.08.2026, 18:00–20:00, Americano Mixed, Padel Haus Großmehring).
  - Karte: Tag (Times 22), Monat (Centauri 16, z. B. „AUGUST 2026“),
    Zeile (Format · Modus · Ort), Uhrzeit von + „bis {to}“ (Centauri 15).
  - Zwei `GlassCircle` 40: „In den Kalender“ (lädt `ritmo-event-{date}.ics`)
    und „Route“ (Google Maps mit `maps`).
  - Leer: kursiv „Gerade steht kein Event an — der nächste Termin erscheint
    hier.“
- **„Deine Spiele“** (mt 58):
  - laufendes Match: „{nameA} vs {nameB}“, Unterzeile „Best of Three ·
    läuft“ bzw. „Americano · läuft“ → `match`.
  - Turniere ohne Entwürfe, laufende vor beendeten, neueste zuerst;
    höchstens 3 (mit laufendem Match 2). Unterzeile „{Format} · beendet“
    bzw. „{Format} · Runde n · {Datum}“; Punkt orange, wenn läuft. Tipp →
    `tournament-play` bzw. `tournament-leaderboard`.
  - „Alle in Live ›“, wenn es mehr gibt → Tab Live.
  - Leer: „Noch nichts gespielt — starte oben ein Match oder ein Turnier.“
- `TabBar` aktiv „home“.

**Bewegung:** Die Deko-Zeichen reagieren auf Wischen (`useDecoSpring`):
Feder, Welle durch das Muster; reduzierte Bewegung → still (Details 07).

**Abweichungen von Hausregeln (gewollt):** vierte Schrift Times nur hier
groß; Ziffern in Centauri auf der Event-Karte (ab 15 px). Zeile „AUGUST
2026“ bei 390 pt Breite prüfen.

**Daten:** `ritmo_tourneys`, `ritmo_bo3`/`ritmo_am`/`ritmo_cfg` (laufendes
Match), `ritmo_onboarded`, `events`.

**SwiftUI:** `ScrollView` mit `.background { PhotoBackdrop() }`, Kopfleiste
als `safeAreaInset(edge:.top)` mit `.background(.ultraThinMaterial.opacity(
scrolled ? 1 : 0))`; `.ics` per `ShareLink` einer temporären Datei oder
EventKit (`EKEventEditViewController`, schöner auf iOS); Route per
`MKMapItem.openInMaps` oder Google-Maps-URL.

---

## 7. Live (`Live`, src/App.jsx:16093) — [ECHT]

**Zweck:** alles, was läuft, Entwürfe und Beendetes; Löschen, Teilen,
Papierkorb.

**Einstieg:** Tab „Live“, Home „Alle in Live ›“, im Turnier „Live“.

**Kopf (`ScreenHeader`):**
- Titel „Laufende Spiele und Turniere.“ bzw. leer „Keine laufenden Spiele.“
- Vorspann „← Wische nach links für Optionen“ bzw. leer „Hier erscheinen
  deine laufenden Matches und Turniere.“
- Rechts Glaskreis 44 mit Mülleimer (Bedienhilfe „Alle Spiele & Turniere
  löschen“) → `ResetModal`: Titel „Alles löschen“, Text „Laufendes Match und
  alle Turniere samt Entwürfen werden aus dem Live-Screen entfernt. Die
  Turniere liegen danach 7 Tage im Papierkorb.“, Frage „Wirklich alle
  Spiele & Turniere löschen?“, Knopf „Alle löschen“. Folge: alles in den
  Papierkorb, Undo-Toast „Spiele & Turniere in den Papierkorb“. Eine
  beigetretene Online-Session bleibt.

**Leere Liste:** zwei gestrichelte Karten
- „Neues Turnier“ / „Assistent · in 7 Schritten startklar“ → neuer
  Turnier-Assistent (wie Hub „Turnier starten“).
- „Einzelnes Match“ / „Best of Three oder Americano“ → `single-setup`.

**Gruppen** (Überschrift `HEAD_SERIF` 24): „Laufend & anstehend“,
„Entwürfe“, „Beendet“. Jeder Eintrag in einer `SwipeableCard` (7589).

**Einträge:**
- **Match-Karte** (laufendes Single Match) mit Play-Pille ▶ → `match`.
- **Beigetretenes Online-Turnier**: „Online-Turnier, {name}“, „PIN X,
  Tippen zum Wiedereintreten“ → `remote`.
- **`LiveTourneyCard`** (16001), laufend = große Karte: Format als Ressort
  (Centauri); Name in Libre Caslon 28, höchstens 2 Zeilen (mit Titelbild:
  Bild 150 hoch als Kopf); „Runde n“ mit einem Segment je Court der
  laufenden Runde (orange = bestätigt) und „done/n“; unten `OrbStack` (4
  Kugeln à 28 + „+n“), „n Courts“, Pille „Weiter ›“. Die Karte ist der Knopf
  → `tournament-play`. **Kein Timer** auf der Karte.
- Beendet / Entwurf = schlanke Zeile: Pokal bzw. Stift (oder Titelbild 46),
  Name Caslon 19, „Sieger X · Datum“ bzw. „Entwurf · Format · n Spieler“.
  Tipp → Endstand bzw. Konfigurator mit Entwurf.

**Wischen (`SwipeableCard`):** nach links legt drei Aktionen frei: „mehr“,
„Teilen“, „Löschen“; ganz durchziehen löscht (Schwelle Leiste + 60 px,
Haptik beim Überschreiten). Achse zuerst (ab 8 px, |dx| > 1,4·|dy|).
Löschen gleitet hinaus, dann schließt sich die Lücke, dann Undo-Toast
(„Match gelöscht“, „Turnier in den Papierkorb“, „Entwurf in den
Papierkorb“).

**Teilen:** beendetes Turnier → PDF (`exportTourneyPdf`, 04/06b); sonst Text
über das Share-Sheet bzw. Zwischenablage („In die Zwischenablage kopiert!“).

**Mehr-Sheet:** Titel, Unterzeile, Spieler-Chips, Knöpfe „Öffnen“ bzw.
„Ansehen“, „Teilen“ (während Export „PDF wird erstellt …“), „Löschen“ bzw.
bei Online-Turnier „Verlassen“.

**Papierkorb-Zeile** (nur wenn etwas drin ist, am Listenende, gestrichelt):
„Papierkorb“, „n Turnier(e) · 7 Tage“ → `TrashSheet`.

**`TrashSheet`** (15904):
- „PAPIERKORB“ (Ressort), Titel „n Turnier(e)“ (Space Grotesk, weil Zahl),
  „Nach 7 Tagen räumt sich der Papierkorb selbst auf.“
- Je Zeile: Name, „Format · n Spieler · Entwurf/beendet“, „Noch n Tag(e)“
  bzw. „Wird gleich gelöscht“ (rot bei ≤ 1 Tag). Rechts zwei Kreise: ↺ gelb
  (zurückholen), Mülleimer rot (endgültig). **Kein Wischen** im Papierkorb.
- Ab 2 Einträgen „Papierkorb leeren“ → `ResetModal` „Papierkorb leeren“ /
  „N Turniere werden endgültig gelöscht. Das lässt sich nur direkt danach
  noch rückgängig machen.“ / „Wirklich endgültig löschen?“ / „Endgültig
  löschen“; danach Undo-Toast „Papierkorb geleert“.

**Daten:** `ritmo_tourneys`, `ritmo_trash` (`purgeTrash` bei jedem Lesen/
Schreiben, `TRASH_DAYS` 7, `TRASH_MAX` 30), `ritmo_joined`, Match-States.

**SwiftUI:** `List` mit `.swipeActions(edge:.trailing, allowsFullSwipe:true)`
(drei Aktionen, Vollwisch = Löschen) — das ist das native Gegenstück und
ersetzt die eigene Wischlogik. Mehr-Sheet und Papierkorb als `.sheet` mit
`.presentationDetents([.medium,.large])`. PDF über `ShareLink`/
`UIActivityViewController`.

---

## 8. Suche (`SearchHub`, src/App.jsx:5125) — [MOCK]

- `ScreenHeader` Ressort „Entdecken“, Titel „Suche“.
- Eine Glaskarte (Innenabstand 36 / 26), zentriert: Kreis 52 mit Lupe,
  darunter Times 20: „Hier findest du bald einen Marketplace, Communities
  und Clubs.“
- `TabBar` aktiv „suche“.
- Spielersuche, fremde Profile, Clubs, Club-Chat und Follower sind
  **ausgebaut** (CLAUDE.md „Die soziale Schicht ist ausgebaut“). Nicht
  nachbauen; die Daten-Flags im Profil (`private`, `hideDna`, `hideStats`,
  `hideMatches`, `matchPrefs.players`) bleiben liegen.

**SwiftUI:** `Tab(role:.search)` mit einem `ContentUnavailableView`-artigen
Inhalt (eigener Stil, kein Systemlook).

---

## 9. RITMO Post (`RitmoPost`, src/App.jsx:17736) — [MOCK]

**Einstieg:** Glocke auf Home. **Ausgang:** Home-FAB unten links.
- Foto. `ScreenHeader` (pad 16): Ressort „RITMO“, Titel „Post“, Vorspann
  „Updates und Events an einem Ort.“, Glocke 30.
- Zwei Reiter als Pillen nebeneinander (Radius 13, 12 px): „Updates“
  (`notify`) und „Events“; aktiv weiß gefüllt mit dunkler Schrift. Je
  Reiter wäre ein roter Punkt möglich (`notifByTab`), steht aber fest auf 0.
- Inhalt „Updates“: `RitmoPostEmpty` (Glas, Innenabstand 40 / 28,
  zentriert, Glyph orange): „Noch keine Benachrichtigungen“ / „Match-Reminder,
  Turnier-Alerts und Updates landen hier, sobald sie für dich relevant
  sind.“
- Inhalt „Events“: `POST_EVENTS` ist **leer** → „Noch keine Events“ /
  „RITMO Turniere, Open Days und Meetups in deiner Nähe — sobald die ersten
  Daten verfügbar sind.“ (Die Karte `PostEventCard` für spätere Einträge:
  Fünffarb-Streifen, Datumsplakette, Ressort, Titel, Ort, Tickets,
  „Zur Event-Seite →“.)
- Der Chats-Reiter ist mit der sozialen Schicht entfernt.

**iOS:** Screen mit leerem Zustand übernehmen oder ganz streichen und die
Glocke ausblenden, bis es echte Benachrichtigungen gibt. Die Events der
Startseite sind die echten Termine.

---

## 10. Profil

### 10.1 Profil (`Profile`, src/App.jsx:3453) — [ECHT]

**Zweck:** Magazin-Titelseite des eigenen Profils mit **einer** großen Zahl.

**Layout:**
- Hintergrund `ProfileBackdrop(profile.wallpaper)` (Foto der Startseite oder
  Verlauf mit Korn, `content/wallpapers.json`).
- Kopf: Schriftzug auf Höhe der Startseite, rechts `GlassCircle` 44 mit
  Stift → `profile-about`.
- Zeile: Avatar 52 (Tipp → `AvatarMenu`), daneben Meta „{Stil} · {Seite}“
  und die Hand; leer: „Tipp aufs Bild: Foto und Hintergrund“.
- Name `HEAD_SERIF` 64 / 52 / 42 je nach Länge, mit orangem Punkt am Ende
  (`displayName = nickname || name || 'Spieler'`).
- Ressort „RITMO Level“; Zahl `SlotNumber` 104 px / 300 (Slot-Machine:
  jede Ziffer eine Walze, beim ersten Erscheinen dreht Walze 1 eine Runde,
  Walze 2 zwei, Walze 3 drei; 1,4 / 1,95 / 2,5 s,
  `cubic-bezier(.3,.05,.12,1)`; bei Änderung nur die betroffene Walze
  vorwärts; reduzierte Bewegung: sofort).
  Rechts daneben Tier (L1–L7) und Label, ggf. „, geschätzt“.
  Ohne Level: „Noch nicht bestimmt — es ergibt sich aus deinen ersten
  Matches.“
- Geschätztes Level: Tipp auf die Zahl öffnet −/+ (Schritt 0,03, Bereich
  0,3–7), Text „Geschätzt — bis genug Matches geloggt sind, stellst du es
  selbst.“, Knopf „Fertig“.
- `ProfileTrio`: Matches, „X %“ Siege, Turniere (linksbündig, Haarlinien).
- Drei Zeilen (`ProfileLink`): „RITMO DNA“ (Stilname oder „bestimmen“) →
  `profile-dna`; „Match-Verlauf“ (Anzahl) → `profile-history`; „Über mich &
  Details“ → `profile-about`.
- Beim Scrollen erscheint oben eine Glasleiste mit dem Namen.
- `TabBar` aktiv „profil“.

**Daten:** `ritmo_profile`, `useProfileStats` (`dbLoadMatchStats` aus
Supabase, sonst lokal aus dem Match-Log), Turnierzahl aus `ritmo_tourneys`.
Offline: lokale Werte.

**`AvatarMenu`** (3352, Sheet): Ressort „Profilbild“, „Was möchtest du
ändern?“; Zeilen „Foto wählen“ bzw. „Neues Foto wählen“ (Bild wird auf
256 px als JPEG neu kodiert, EXIF weg), „Hintergrund ändern“ →
`WallpaperSheet`, „Foto entfernen“ (rot, nur mit Foto).

**`WallpaperSheet`** (3400): Ressort „Profil“, Titel „Hintergrund“, Knopf
„Fertig“; Raster 2 Spalten, Kacheln 200 hoch mit Vorschau, Name, Untertitel,
orangem Haken auf dem gewählten. Tipp übernimmt sofort
(`profile.wallpaper`).

**SwiftUI:** `ScrollView` im Profil-Tab-Stack; Foto über `PhotosPicker`,
dann `UIImage` → 256 px → `jpegData(0.8)` (Metadaten fallen weg).
`SlotNumber` als eigene View mit `TimelineView`/`withAnimation` auf
`offset` je Walze (Details 07).

### 10.2 Gemeinsamer Rahmen der Unterseiten (`ProfileSub`, 3582)

Schriftzug, Ressort, Schlagzeile (52, bis 64), Haarlinie; unten Home-FAB
links, Person-FAB rechts (Bedienhilfe „Zurück zum Profil“). Hintergrund wie
das Profil. **SwiftUI:** `push` im Profil-Stack, Tab-Leiste ausgeblendet,
Bodenleiste mit zwei Glaskreisen.

### 10.3 RITMO DNA (`ProfileDNA`, 3620) — [ECHT]

- Ohne Stil: Titel „Noch offen.“, „Vier Fragen — dann kennt RITMO dein
  Spiel.“, Knopf „Spielstil bestimmen“ → `welcome`.
- Mit Stil: Titel „{Name}.“, Untertitel, Leitspruch, Poster 250 hoch;
  „Dein Mix“ = Anteil der Quiz-Antworten je Stil in Prozent mit 2-px-Balken
  (echte Werte aus `quizAnswers`, **keine** erfundenen Stärken);
  „Kernwerte“; „Zweitstil“; Zeilen „Alles über {Name}“ →
  `profile-ritmodna` und „Spielstil-Test wiederholen“ → `welcome`.

### 10.4 Alles über den Stil (`ProfileRitmoDNA`, 1898) — [ECHT, alte Gestaltung]

Älterer, ausführlicher Stil-Screen (nicht auf die Magazin-Sprache
umgestellt):
- Kopf mit Verlauf in Stil-Akzentfarbe: „Spielerprofil“, „RITMO DNA“ (DNA
  in Akzent), „Kenne deinen Stil. Finde deinen Rhythmus.“
- Darunter eine Schublade (Grund `T.bg`, oben Radius 20): Spielkarte des
  Stils (dreht sich herein, Charakter je Stil aggro/calm/creative),
  Leitspruch in Anführungszeichen, Beschreibung, drei schwebende
  Stil-Zeichen, Abschnitte „Die Persönlichkeit dahinter“, „Worauf du achten
  musst“ (mit Schwächen-Chips), „So spielt man gegen dich“.
- Karte „Skill“ mit Ring (Level/7) und Tier-Beschreibung
  (`SKILL_DESCRIPTIONS`, `content/skills.json`).
- Karte „Beste Partner-Chemie“: zwei Partner-Stile mit Begründung und
  Plakette „S-TIER“ — **redaktionell**, keine Berechnung.
- `MatchBar` mit Person-Knopf „Zurück zum Profil“.

**iOS:** in den Magazin-Stil der übrigen Profil-Unterseiten überführen,
Inhalte aus `content/styles.json`.

### 10.5 Match-Verlauf (`ProfileHistory`, 3860) — [ECHT]

- `ProfileTrio`: Siege, Niederlagen, Serie („S n“ / „N n“).
- `LevelChart` (3696): Ressort „Level-Verlauf“, Veränderung „unverändert“
  oder ±x, „in N Wochen“, Knopf mit Zeitraum „3 W“ → „6 W“ → „12 W“ reihum
  (Rechteck mit runden Ecken). Ohne Level: „Sobald du ein RITMO Level hast,
  siehst du hier, wie es sich entwickelt.“; weniger als 2 Punkte im Fenster:
  „Der Verlauf füllt sich mit jedem gespielten Match.“ Daten
  `ritmo_level_log`.
- Reiter „Alle“ / „Single Match“ / „Turnier“.
- Leer: „Hier ist noch nichts dabei.“ (gefiltert) bzw. „Noch keine Matches —
  spiel ein Single Match oder ein Turnier, dann steht es hier.“
- Gruppen nach Monat, je höchstens 60. `MatchCard` (3822) als Anzeigetafel:
  „Sieg“/„Niederlage“/„Gespielt“, „{event} · {Datum}“, beide Teams mit
  Namen, eigenes Team mit „DU“; Satz-Matches **immer drei Satzspalten**
  (nicht gespielter Satz = gedimmter Strich). Alte Einträge ohne Namen:
  „Dein Team“ / „Gegner“.
- Daten: `dbLoadMatchHistory` (Supabase `ritmo_matches`, sonst lokales Log
  `logMatchLocal`), `normMatch`.

**SwiftUI:** Swift Charts (`LineMark` + `PointMark`) für `LevelChart`;
`Picker(.segmented)` im eigenen Stil für die Reiter; `LazyVStack` mit
`Section`-Köpfen je Monat.

### 10.6 Über mich (`ProfileAbout`, 3916) — [ECHT]

- Spruch: Tipp öffnet Bearbeiten (mehrzeilig, max. 200, Platzhalter „Dein
  Spruch fürs Profil … (max. 200 Zeichen)“, Zähler, „Abbrechen“ /
  „Speichern“). Leer steht „Dein Spruch fürs Profil — tippen zum Schreiben.“
- „Auf dem Platz“: Schlaghand, Court-Seite.
- „Konto“: „Profil bearbeiten“ → `profile-edit`; „Match-Präferenzen“ →
  `match-prefs`; „Onboarding wiederholen“ → `welcome`; „Statistik
  zurücksetzen“ (rot).
- Bestätigung Statistik: „Alle Statistiken auf 0 setzen? Geloggte Matches
  und das laufende Scoreboard werden gelöscht — das lässt sich nicht
  rückgängig machen.“ — „Abbrechen“ / „Auf 0 setzen“. Wirkung
  (`resetStats`): Scoreboards zurück, lokales Match-Log leer, eigene
  `ritmo_matches` in Supabase gelöscht, `matchesPlayed`/`winsCount` = 0,
  `statsResetAt` gesetzt.

### 10.7 Profil bearbeiten (`ProfileEdit`, 3988) — [ECHT]

- Kopf: Ressort „Profil“, Titel „Bearbeiten“, „Name, Spitzname und
  Vorlieben — jederzeit änderbar.“
- Felder „Name“ (Platzhalter „Dein Name“) und „Spitzname, wird in der App
  angezeigt“ („z. B. Felix“).
- „Bevorzugte Hand“: „Rechts“ / „Links“. „Bevorzugte Seite“: „Ad-Seite“ /
  „Deuce-Seite“ / „Beides“.
- „Zurücksetzen“: „Spiele & Statistik zurücksetzen“ → Bestätigung „Alle
  geloggten Matches und das laufende Scoreboard werden gelöscht. Das kann
  nicht rückgängig gemacht werden.“ — „Abbrechen“ / „Zurücksetzen“.
- Speichert sofort in `ritmo_profile` (+ DB-Sync).

### 10.8 Match-Präferenzen (`MatchPrefs`, 4234) — [gespeichert ECHT, Wirkung MOCK]

**Einstieg:** nur „Über mich“ → „Match-Präferenzen“ (die Herz-Karte auf
Home gibt es nicht mehr).
- `ScreenHeader` Ressort „Entdecken“, Titel „Matches für dich“, Vorspann
  „Sag uns, wie du spielen willst — wir schlagen passende Matches vor.“,
  Herz-Glyph.
- Karte „Mit wem willst du spielen?“ / „Spielstile, die dir liegen —
  Mehrfachauswahl.“: waagerecht scrollende Stil-Karten (124 breit).
- Karte „Spielort“ / „Padel-Clubs in deiner Nähe — tippe einen Pin oder
  Club an.“: **Mock-Karte** mit `NEARBY_CLUBS`: Padel Haus Großmehring
  2,1 km, Padel Arena Ingolstadt 8,4 km, Munich Padel Club 58 km (feste
  Werte, keine Ortung).
- Karte „Tag & Uhrzeit“ / „An welchen Tagen und in welchem Zeitfenster
  passt es dir?“: Mo–So als Pillen, Zeit von/bis (Standard 18:00–20:00).
- Gespeichert in `profile.matchPrefs = {styles, players, location, days,
  from, to}`. **Vorschläge gibt es nirgends.**
- `MatchBar` mit Home.

**iOS:** erst bauen, wenn es Vorschläge gibt; dann Karte mit MapKit und
echter Club-Liste.

---

## 11. Einstellungen

### 11.1 Übersicht (`Settings`, src/App.jsx:16645) — [ECHT]

**Einstieg:** Menü-Knopf auf Home. **Ausgänge:** Karten → Unterseiten;
Home-FAB; rechts Person-FAB „Zurück zum Profil“ → `profile` (Achtung:
Zurück führt zum Profil, obwohl der Einstieg Home war — auf iOS einfach
Stack-Zurück).
- `ScreenHeader` Titel „Einstellungen“, Zahnrad.
- Suchfeld „Einstellungen durchsuchen…“; filtert Karten nach Titel/
  Beschreibung, Treffer hervorgehoben (`Hl`).
- `SettingsCard` (16612): Glas, Glyph-Kreis 42, Titel Times 19,
  Beschreibung kursiv 12,5 px, Chevron:
  - „Steuerung“ / „Score-Gerät, Sprachansagen und mehr.“
  - „Anpassung“ / „Wähle dein Erscheinungsbild.“
  - „Privatsphäre“ / „Deine Daten — Export und Löschung.“
  - „Benachrichtigungen“ / „Match-Reminder und Turnier-Alerts.“
  - „Sicherheit“ / „Passwort, Sessions, Zwei-Faktor.“
  - „Rechtliches“ / „Impressum, Datenschutz, Nutzungsbedingungen.“
  - „Abmelden“ (orange) → abmelden, `login`.

**Unterseiten-Rahmen (`SettingsSubLayout`, 16759):** Glyph-Kreis 46,
Ressort „Einstellungen“ (Centauri 11, orange), Titel `HEAD_SERIF` 34,
Beschreibung kursiv 14 px; unten Home-FAB links, Zahnrad-FAB rechts
„Zurück zu Einstellungen“. Bausteine: `SettingsSection` (Glas, Radius 16,
Innenabstand 18 / 18 / 6, Abschnittstitel Times 21), `SettingsToggleRow`
(Titel 16 / 600, Beschreibung 11 px, Schalter rechts), `SettingsToggle`
(48 × 28, an = orange), `SettingsFlash` (grün/rot, 4 s).

**SwiftUI:** `NavigationStack` mit eigenem Listen-Look (keine
`Form`-Optik, sondern Glas-Karten), `.searchable` für das Suchfeld,
`Toggle` mit `.tint(T.o)`.

### 11.2 Steuerung (`SettingsSteuerung`, 16820) — [ECHT, zwei Zeilen MOCK]

Titel „Steuerung“, Beschreibung „Wie Punkte vergeben werden, Klang &
Stimme.“
- **„Score-Gerät“** (`ritmo_input`), Zeilen mit Glyph, Titel 15 / 600,
  Unterzeile 11 px, Haken orange:
  - „Smartphone“ / „Tippen auf die Score-Karten“
  - „Presenter“ / „Page Up / Page Down Tasten“
  - „Smart Ring“ / „Bluetooth Scroll-Ring am Finger“
  - „Smartwatch“ / „Bald verfügbar“ — deaktiviert, **[MOCK]**
  - „Flic Button“ / „Bald verfügbar“ — deaktiviert, **[MOCK]**
  - Bei Presenter/Ring: Fragezeichen-Knopf schaltet zwischen
    **Eingabetester** (`InputTester`, 16520: „Eingabe testen“, „Warte auf
    Eingabe...“, zeigt `key`/`code`, frisch 1,5 s orange) und
    **Tastenbelegung**:
    - Presenter: „Tasten-Belegung:“ „Page Up → Punkt Team A“, „Page Down →
      Punkt Team B“, „Doppelklick Page Up → Letzten Punkt rückgängig“,
      „Doppelklick Page Down → Spiel zurücksetzen“.
    - Ring: „2 → Punkt Team A“, „4 → Punkt Team B“, „1 → Letzten Punkt
      rückgängig“, „Leertaste → Spiel zurücksetzen“; „Reset rückgängig:“
      „Nach Reset hast du 1,5 Sekunden Zeit, durch erneutes Drücken der
      Leertaste den vorherigen Spielstand wiederherzustellen.“; kursiv
      „Setup: Ring per Bluetooth koppeln, RITMO Padel öffnen, drücken —
      funktioniert sofort.“
- **„Sprachansage“** / „Score wird vom RITMO-Voice angesagt.“ Schalter
  (`ritmo_voice`). Die mp3-Basis-URL (`ritmo_voice_url`) hat hier kein Feld.
- **„Timer-Klingelton“** / „Globaler Ton — spielt beim Ablaufen aller Timer
  (Americano + Turnier-Runden).“ (`ritmo_ring`): „RITMO“ (Original RITMO
  Timer-Ton, Standard), „Dramatisch“ (Dramatischer Countdown), „Glocke“
  (Warmes Glockenspiel, aufsteigend), „Signal“ (Modernes Doppel-Signal),
  „Fanfare“ (Sportliche Fanfare zum Rundenende). Je Zeile Play-Knopf 30
  „Vorhören“, Haken auf dem gewählten. (Quelle src/audio.js; zwei sind
  mp3, der Rest synthetisch, siehe 04.)

**iOS:** Tastenereignisse über `UIKeyCommand`/`.onKeyPress` (iOS 17) in
einer Hosting-View, die im Match **Erstfokus** behält (Web `KeyCapture`
mit verstecktem Input, 16426). Klingeltöne als gebündelte Dateien
(synthetische vorher als .caf rendern) über `AVAudioPlayer`, Audio-Session
`.playback` mit `.mixWithOthers`.

### 11.3 Anpassung (`SettingsAnpassung`, 16973) — [ECHT]

Titel „Anpassung“, „Wähle dein Erscheinungsbild.“
- „Theme“: eine einzige Zeile „RITMO Liquid Glass“ / „iOS-Look — dunkles
  Milchglas, farbiges Licht“ mit Haken (andere Themes sind aus der Auswahl
  genommen). **iOS:** Abschnitt weglassen.
- „Anzeige“: „Tablet-Modus“ / „Score-Anzeige wird für iPad-Größen optimiert:
  größere Karten, dickere Zahlen, mehr Luft. Service-Indikator und
  Punkte-Verlauf bleiben erhalten.“ (`ritmo_tablet`; im Match Faktor 1,35).
  **iOS:** automatisch per `horizontalSizeClass == .regular`, Schalter
  optional behalten.
- „Regelwerk“: „Animationen in 3D“ / „Court, Aufschlag, Wände und die
  Formate als 3D-Szene — zum Drehen waagerecht ziehen. Aus: die flachen
  Zeichnungen, sparsamer im Akku.“ (`ritmo_rules3d`, Standard an).

### 11.4 Privatsphäre (`SettingsPrivatsphaere`, 17187) — [ECHT]

Titel „Privatsphäre“, „Deine Daten — Export und Löschung.“
- Abschnitt „Deine Daten (DSGVO)“: „Du hast jederzeit Anspruch auf eine
  Kopie deiner Daten und auf deren Löschung. Der Export enthält dein Profil
  + alle lokal gespeicherten Einstellungen als JSON-Datei.“
- „Meine Daten exportieren ↓“ → JSON `{exportedAt, app:'RITMO Padel',
  profile, localStorage:{alle ritmo_*}}` als `ritmo-export-JJJJ-MM-TT.json`;
  Flash „Export gestartet — schau in deine Downloads.“ / „Export
  fehlgeschlagen: …“.
- „Konto und Daten löschen ›“ (rot) → `settings-konto`.
- Das frühere Ressort „Sichtbarkeit“ ist entfernt.

**iOS:** Export über `ShareLink(item: fileURL)` bzw. `.fileExporter`; Inhalt
= alle persistierten Modelle (SwiftData/JSON) statt localStorage.

### 11.5 Benachrichtigungen (`SettingsBenachrichtigungen`, 17273) — [Einstellungen ECHT, Versand MOCK]

Titel „Benachrichtigungen“, „Push, In-App-Hinweise, Sound & Vibration.“
- „Push-Status“: „Push-Benachrichtigungen“ mit Punkt + Status „Aktiv“
  (grün `#7ED39C`) / „Blockiert“ (rot `#FF8A8A`) / „Nicht verfügbar“ /
  „Nicht aktiviert“; Knopf „Aktivieren“ (orange) außer bei aktiv/nicht
  verfügbar. Flash-Texte: „Dein Browser unterstützt keine
  Push-Benachrichtigungen.“, „Benachrichtigungen sind blockiert — bitte in
  den System-Einstellungen freigeben.“, „Push aktiviert. Wir melden uns nur,
  wenn es wichtig ist.“, „Push wurde abgelehnt.“ Bei blockiert die Box
  „Browser/System hat Push blockiert. Du musst es in den
  System-Einstellungen wieder freigeben, bevor wir dir senden dürfen.“
- „Was wir senden dürfen“ (gedimmt ohne Push): „Match-Reminder“ / „15
  Minuten und 1 Stunde vor einem geplanten Match.“; „Turnier-Updates“ /
  „Ready-Check, neue Runde, Score-Approval.“
- „In-App-Verhalten“: „Sound“ / „Kurzer Ton bei neuen In-App-Mitteilungen.“;
  „Vibration“ / „Haptisches Feedback (sofern vom Gerät unterstützt).“;
  „Roter Marker im RITMO Post“ / „Zeige ungelesene Chats mit einem roten
  Punkt am Tab-Icon.“ (zeigt auf den entfernten Chat — **iOS: weglassen**).
- Gespeichert `ritmo_notify = {matchReminder, tournamentAlerts, sound,
  vibration, redDot}` (alle Standard true). **Es wird nichts gesendet** —
  es gibt keinen Push-Server.

**iOS:** `UNUserNotificationCenter.requestAuthorization`; Status über
`getNotificationSettings`; bei „Blockiert“ Knopf zu
`UIApplication.openNotificationSettingsURLString`. Turnier-Updates könnten
lokal als Notification beim Rundenwechsel kommen (eigene Entscheidung).

### 11.6 Sicherheit (`SettingsSicherheit`, 17408) — [ECHT, 2FA MOCK]

Titel „Sicherheit“, „Passwort, aktive Sessions und Konto-Schutz.“
- „Konto“: „E-Mail“ (aus `auth.getUser()`), „Letzter Login“
  (TT.MM.JJJJ, HH:MM; sonst „—“).
- „Reset per E-Mail“: „Wir senden dir einen Link an deine E-Mail, mit dem du
  ein neues Passwort setzen kannst. So stellen wir sicher, dass wirklich
  nur du es ändern kannst.“ Knopf „Reset-Link senden ›“ (orange; ohne
  E-Mail grau), darunter „Der Link geht an **{email}**.“ Flash „Reset-Link
  an {email} gesendet. Schau in dein Postfach.“ Passwort ändern geht
  **bewusst nur** über die Mail.
- „Sessions“: „Beendet alle aktiven RITMO-Sessions auf allen Geräten. Du
  musst dich danach neu anmelden.“ Knopf rot „Auf allen Geräten abmelden ›“
  → `signOut({scope:'global'})`, `ritmo_skip_intro=false`, Flash „Alle
  Sessions beendet. Du wirst gleich abgemeldet …“, Neustart nach 1,5 s.
- „Zwei-Faktor (Coming Soon)“: „TOTP-basierte
  Zwei-Faktor-Authentifizierung (Google Authenticator, 1Password, Authy)
  ist in Vorbereitung.“ + Punkt „In Entwicklung“ — **[MOCK]**.

### 11.7 Rechtliches (`SettingsRechtliches`, 17109) — [ECHT]

Titel „Rechtliches“, „Impressum, Datenschutz und Nutzungsbedingungen.“
- Akkordeon aus `LEGAL_SECTIONS` (src/legal.js, `content/legal.json`): je
  Abschnitt Titel 15 / 700 + Unterzeile 11,5 px, Chevron dreht 90°,
  geöffnet orange Kontur und Titel; immer nur einer offen; `buzz(6)`.
- Blöcke: `h` (Centauri 11,5), `p` (13 px), `ul` (Striche orange), `kv`
  (Schlüssel 96 breit / Wert).
- Fußzeile „Stand: {STAND}“.
- Die Betreiberangaben (`OPERATOR`, `PROCESSORS`) sind vor dem Launch
  auszufüllen — für den App Store zusätzlich eine Datenschutz-URL.

**SwiftUI:** `DisclosureGroup` je Abschnitt im eigenen Stil.

### 11.8 Konto löschen (`SettingsKonto`, 17574) — [ECHT]

**Einstieg:** Privatsphäre → „Konto und Daten löschen“.
- Rote Box: „Achtung“ (Versal, rot), „Diese Aktion ist endgültig.“, „Profil,
  Matches, RITMO DNA, Turnier-Historie — alles wird unwiderruflich gelöscht.
  Wir können das nicht rückgängig machen. Wenn du dir unsicher bist, melde
  dich erstmal nur ab; dein Konto bleibt erhalten.“
- Glaskarte: „Zur Bestätigung tippe das Wort **LÖSCHEN** in das Feld:“, Feld
  (Großbuchstaben, keine Autokorrektur, Platzhalter „LÖSCHEN“), Knopf
  „Konto endgültig löschen“ (rot `#E84545`, aktiv erst bei exakt
  „LÖSCHEN“, beschäftigt „Wird gelöscht …“), Fehlertext darunter
  („Konto konnte nicht gelöscht werden.“).
- Knopf (Kontur) „Doch nicht — zurück zu den Einstellungen“.
- Ablauf: `auth.deleteAccount()` → Edge Function `delete-account` (User-ID
  aus dem JWT, siehe 04) → `wipeLocalData()` (alle `ritmo_*`) → harter
  Neustart der App.

**iOS:** Pflicht für den App Store (Konto-Löschung in der App). Nach Erfolg:
alle lokalen Daten löschen (SwiftData-Store, `UserDefaults`-Domain,
Keychain-Session) und `AppModel` neu aufbauen → Splash.

---

## 12. Single Match

### 12.1 Aufstellung (`SingleSetup`, src/App.jsx:5323) — [ECHT]

**Einstieg:** Home „Match“, Live (leer) „Einzelnes Match“.
**Ausgang:** „Match starten ›“ → `match`; Home-FAB.

**Layout:**
- Foto. `ScreenHeader` Ressort „Spielen“, Titel „Single Match“, Vorspann
  „Vier Namen, ein Modus — los geht’s.“
- `SectionRule` „Aufstellung“ (top 4): ein Court von oben — oben „Team
  zwei“ (Plätze 2, 3), in der Mitte die Netzlinie mit Pille „Netz“, unten
  „Team eins“ in Orange (Plätze 0, 1).
- Jeder Platz: Kreis 46 mit Initialen (Platz 0 mit oranger Kontur),
  darunter unterstrichenes Feld 15 / 700, Platzhalter „Dein Name“ bzw.
  „Spieler n“; unter Platz 0 „Du“. Fokus markiert den ganzen Text.
  Vorbelegung `[Profilname, 'Spieler 2', 'Spieler 3', 'Spieler 4']` bzw.
  die letzten `cfg.players`.
- `SectionRule` „Modus“: zwei Karten (gewählt: orange Kontur, Schein,
  Radio-Punkt):
  - „Best of 3“ / „Sätze, 15 · 30 · 40, Einstand“
  - „Americano“ / „Jeder Ballwechsel ein Punkt, mit Timer“
- Nur die Optionen des gewählten Modus (weiße Pillen):
  - Best of 3 — „Golden Point“: „Aus“ / „Sofort“ / „2. Einstand“ /
    „3. Einstand“ (`goldenPointAfter` = null / 0 / 1 / 2). Erklärung:
    „Klassisch: nach Einstand braucht es zwei Punkte Vorsprung.“ / „Beim
    ersten Einstand entscheidet der nächste Punkt.“ / „Ab dem N. Einstand
    entscheidet der nächste Punkt.“
  - Americano — „Spielziel“: „21 gesamt“ / „Ohne Limit“ (`amLimit` 21 / 0).
    Erklärung: „Gespielt wird, bis 21 Punkte vergeben sind — etwa 18:3 oder
    11:10. Den Timer stellst du im Match ein.“ / „Gespielt wird auf Zeit —
    den Timer stellst du im Match ein.“
- Großer Knopf „Match starten ›“ (orange, 17 / 800), darüber/darunter die
  Zusammenfassung: „Best of 3 · mit Vorteil“ / „· Golden Point“ / „· Golden
  Point ab N. Einstand“ bzw. „Americano · 21 Punkte gesamt“ / „· ohne Limit“.
- `MatchBar` Home.

**Start:** `cfg = {players, nameA:'{Spieler 1} & {Spieler 2}', nameB:'{Spieler 3} & {Spieler 4}',
format, amLimit, goldenPointAfter}` (leere Felder fallen auf „Spieler n“ zurück) (`ritmo_cfg`), Scoreboard zurückgesetzt, → `match`.
Team A ist immer das Team des Nutzers (kein Seitentausch).

**SwiftUI:** Namensfelder als **Funktion/ViewBuilder** mit festem
`@FocusState`-Feld je Platz (nicht als neu erzeugte Unter-View, sonst
geht der Fokus verloren — derselbe Fallstrick wie im Web).

### 12.2 Match — Hochformat (`Match`, 5506) — [ECHT]

**Zweck:** Scoreboard; die **ganze** Teamfläche ist der Punkt-Knopf.

**Layout (oben → unten):**
- Foto `dim .32`, Inhalt ab `safe + 54`.
- Kopf: „Match“ (Centauri 11, orange), Titel „Best of Three“ bzw.
  „Americano“ (`HEAD_SERIF` 34). Status-Zeile: „Satz n · Spiel m“ / „Satz n ·
  Tiebreak“ / „Match beendet“ / „Noch X von 21 Punkten“ / „Ohne Punktelimit“.
  Rechts `GlassCircle` 44 „Anzeigetafel im Vollbild“.
- **Panel Team B** (oben), dann **Rückgängig-Kreis** 52 (Grund
  `rgba(20,20,24,.9)`) zwischen den Panels in Daumenhöhe, dann **Panel
  Team A** (unten).
- Panel: Glas, minHeight 150, Radius 28; Sieger orange Kontur + Schein.
  Inhalt: Punkt 10 (A orange, B weiß) + Teamname Times 23; beim
  aufschlagenden Team Pille „Aufschlag rechts“ / „Aufschlag links“ mit
  gelbem Punkt `#E8FF3D`; Satzkreise 22 und „Spiele N“ (bo3) bzw.
  „Punkte“; der Stand 104 / 800. Sonderworte in Times kursiv 42/34:
  „Einstand“, „Vorteil“ (orange), „Golden Point“; beim Vorteil der
  Gegenseite bleibt die Stelle **leer**.
- Verlaufsperlen „Verlauf“ (letzte 20 Punkte, A orange / B weiß).
- Nur Americano: Timer (`TimerCapsule`, 7384; siehe 12.4).
- Zeile „Auf großen Bildschirm spiegeln“ → `CastSheet`.
- `MatchBar`: Home; rechts roter Kreis ↺ „Spielstand zurücksetzen“ →
  `ResetModal` (Standard-Copy, s. §1); nach dem Reset Undo-Toast.

**Logik:**
- Punkt: `buzz(12)`, Reducer (`bo3R`/`amR`, 03) mit `goldenPointAfter`
  und `limit`, Aufblitzen 420 ms. Rückgängig: `buzz([8,40,8])`.
- Aufschlag: Team A beginnt, Wechsel je Spiel; im Tiebreak nach dem
  1. Punkt, dann alle 2; Seite rechts, wenn die Punktsumme des Spiels
  gerade ist.
- Americano „21 gesamt“ endet, wenn **beide zusammen** 21 haben.
- Timer abgelaufen: Klingelton (`ritmo_ring`), `TIME_UP` beendet das Match.
- Sprachansage (wenn an): mp3 `{voiceBaseUrl}/{key}.mp3`, Schlüssel u. a.
  `match-a/b`, `satz-a/b`, `spiel-a/b`, `golden-point`, `einstand`,
  `vorteil-a/b`, `s-15-30` … (04).
- Ende: Match wird geloggt (`dbLogMatch` → Supabase `ritmo_matches`;
  `logMatchLocal` mit `event:'Single Match'`, `user_team:'A'`), Profilzähler
  `matchesPlayed`/`winsCount` steigen.

**Externe Eingabe:** Ring (2 = A, 4 = B, 1 = Rückgängig, Leertaste = Reset;
zweite Leertaste innerhalb 1,5 s nimmt den Reset zurück; Hinweise „↩
Rückgängig“, „↺ Zurückgesetzt, Leertaste erneut für Rückgängig“, „↺ Reset
rückgängig gemacht“). Presenter (PageUp = A, doppelt = Rückgängig;
PageDown = B, doppelt = Reset „↺ Spiel zurückgesetzt“; Doppelklick-Fenster
380 ms).

**Siegkarte:** Abdunkler `rgba(0,0,0,.55)` + Blur 6, Karte
`rgba(18,18,22,.82)`, Radius 28: Pokal 64, „Sieg“ bzw. „Remis“, Teamname
bzw. „Unentschieden“ (`HEAD_SERIF` 32), Ergebnis „6:4 · 3:6 · 7:5“ bzw.
„pA : pB“; Knöpfe „Neues Match“ (orange; setzt den Stand zurück, gleiche
Aufstellung, bleibt im Match), „Letzter Punkt zurück“, „Startseite“.

**Daten:** `ritmo_bo3`, `ritmo_am`, `ritmo_cfg` (laufendes Match überlebt
Neustart), `ritmo_input`, `ritmo_voice*`, `ritmo_ring`, `ritmo_tablet`.

**SwiftUI:** `fullScreenCover` (kein Wisch-zurück). Panels als `Button`
mit eigenem `ButtonStyle` (ganze Fläche). Reducer als `struct
Bo3State`/`AmState` in `RitmoCore`. `.sensoryFeedback(.impact, trigger:)`.
Bildschirm wach halten: `UIApplication.shared.isIdleTimerDisabled = true`
solange das Match läuft.

### 12.3 Match — Vollbild (`bigScreen`)

- Foto `dim .62`, Querformat-tauglich, für TV/Beamer.
- Americano: Fortschrittsbalken 5 px oben, Timer.
- Teamnamen orange 20 / 800; riesige Stände (Größe per `clamp` mit Zoom
  `[1, 1.5, 2, 0.5]`, Tablet startet bei 1,5); Sonderzustände als Ball mit
  Wort (Vorteil orange); Satzpunkte, Games orange.
- **`ServeOrb`** (151): oranger Ring 3 px, Durchmesser `min(36vh, 0,4 ×
  Spaltenbreite)`, rechts neben den Games des aufschlagenden Teams; Pfeil
  aus Sicht des Aufschlägers (von rechts ↖, von links ↗, ±38°); bei
  Teamwechsel gleitet der Ring 0,7 s in die andere Hälfte, bei
  Seitenwechsel dreht nur der Pfeil.
- Unten links Home 42; unten rechts ↺ (rot), Zoom-Pille „1×“, „Vollbild
  verlassen“.

**SwiftUI:** eigener View, auf externem Display über `UIScene` (Rolle
`.windowExternalDisplayNonInteractive`) bzw. AirPlay-Spiegelung.

### 12.4 Timer-Kapsel (`TimerCapsule`, 7384)

- Ruhe: Glaskarte, Titel „Timer“ (Times 21), `MinuteRuler` 1–60 min
  (Standard 10, `cfg.timerMin`), oranger Start-Kreis 52, Zeit „{m}:00“
  41 px.
- Läuft: schwarze Kapsel Höhe 80, getönter Knopf mit orangem Pause/Play,
  Abbrechen-× 52, „Timer“ vor der Zahl (46 / 300, orange; pausiert
  Deckkraft .6).
- Abgelaufen: „Zeit um“ rot, Hauptknopf = Neustart.

**iOS:** Endzeit als `Date` speichern (nicht runterzählen), damit der Timer
Hintergrund und Sperre übersteht; lokale Notification mit dem Klingelton
zum Ablauf; optional Live Activity.

### 12.5 Bildschirm spiegeln (`CastSheet`, 6488) — [Anleitung ECHT, Suche BETA]

- „Anzeigetafel verbinden“ / „Spiegel den Score auf TV, Beamer oder zweiten
  Monitor.“
- Tipp-Box mit „BigScreen einschalten →“ (schaltet Vollbild).
- Geräte-Karussell „iPhone/iPad“, „Mac“, „Android“, „Windows“; das erkannte
  Gerät trägt „Dein Gerät“. Je Gerät Schritte; Empfängername „Court 1“
  („RITMO Score Tafel | Court 1“).
- „Geräte im Netzwerk suchen“ mit Plakette „BETA“ (Presentation API);
  Fehler „Dein Browser unterstützt keinen direkten Bildschirm-Stream. Folge
  der Anleitung unten.“
- „Schließen“.

**iOS:** ersetzen durch `AVRoutePickerView` (AirPlay) und Unterstützung für
ein externes Display (eigene Szene mit der Vollbild-Tafel). Die
Android/Windows-Anleitungen entfallen.

---

## 13. Verwaiste Teaser (`ComingSoon`, src/App.jsx:5158) — [VERWAIST + MOCK]

Ein Bauplan für vier Routen, die nirgends angesprungen werden:

- Foto; Glaskarte (Radius 20, Innenabstand 30 / 24, zentriert): Glyph 52,
  Titel `HEAD_SERIF` 32, Plakette „Bald verfügbar“ (10 / 800, Laufweite 1,6,
  orange auf `T.oSoft`, Radius 9), Beschreibung 16 px `T.t2`.
- Zweite Karte „Was kommt“ (Times 21) mit Aufzählung („–“ orange, 13 px).
- `MatchBar` Home.

| Route | Titel | Beschreibung | „Was kommt“ |
|---|---|---|---|
| `booking-assist` | „Buchungsassistent“ | „Finde freie Courts in deiner Nähe und buche direkt aus RITMO — abgestimmt auf deine Matches und deinen Club.“ | „Court-Verfügbarkeit in Echtzeit“, „Buchung direkt aus dem Match-Setup“, „Vorschläge passend zu deinen Mitspielern“ |
| `news` | „Was gibt es neues?“ | „Alle Updates, neuen Features und Ankündigungen aus der RITMO Welt — gesammelt an einem Ort.“ | „Release Notes zu jeder App-Version“, „Feature-Previews & Abstimmungen“, „Community-Highlights des Monats“ |
| `events` | „RITMO Events“ | „Cups, Socials und Special Events — vom Turnier bis zum Sunset Americano in deinem Club.“ | „Event-Kalender mit Anmeldung“, „Club-Socials & Open Plays“ |
| `weltrangliste` | „Weltrangliste“ | „Die besten Spieler:innen der Welt — und wo du stehst. Offizielle Tour-Rankings plus das RITMO Community-Ranking.“ | „FIP / Premier Padel Rankings“, „RITMO Community-Leaderboard“, „Dein Verlauf über die Saison“ |

**iOS:** nicht bauen. Falls ein Teaser gewünscht ist: eine generische
`ComingSoonView(title:desc:bullets:)`.

---

## 14. RITMO DNA Liga (`LigaScreen`, src/App.jsx:20172) — [VERWAIST]

Vollständig gebaut, aber **ohne Einstieg** (kein `nav('liga')` im Code).
Logik in `src/liga.js`, Sync über Supabase `ritmo_sessions` (kind `liga`,
Merge-Writes wie beim Cup, Realtime + Abfrage alle 6 s), lokal
`ritmo_liga_sync` (`{pin, admin}`) und `ritmo_liga_state`.

- Zyklus 3 Monate: Anmeldung → Gruppenphase (4 Gruppen à 4 Teams, 1 Abend
  pro Woche, Slots 19:00 / 20:15) → Viertelfinale → Halbfinale → Finale
  (+ Platz 3) → Planung. Phasen: „Anmeldung“, „Gruppenphase“,
  „Viertelfinale“, „Halbfinale“, „Finale“, „Planung“.
- Kopf: Zurück-Knopf 40 „‹“, „RITMO Club“ (Ressort), „RITMO **DNA Liga**“,
  Phasen-Pille. Reiter „Start“, „Gruppen“, „KO“, „DNA“, (Admin) „Admin“.
- Ohne Liga: `LigaLanding` (19966) — erklärende Seiten im Apple-Look
  („Dein Club. Deine Saison.“, „Ein Zyklus. Drei Monate.“, „16 Teams. 4
  Gruppen. 4 Courts.“, „Der Weg ins Finale.“, „Dein Stil zählt doppelt.“,
  „In drei Schritten auf den Court.“, „Bereit? Gib den Liga-Code deines
  Clubs ein.“), Code-Feld, „Neue Liga erstellen“. Fehler „Keine Liga unter
  diesem Code gefunden.“
- Start: „Code XXXX“, „n/32 angemeldet“, „Jetzt anmelden“, „Du bist
  angemeldet ✓ — Team: …“, „Bitte bestätigen“ / „Dein nächstes Spiel“,
  „Meine Spiele“, „Angemeldete Spieler“.
- Ergebnis-Flow: eintragen („Ergebnis eintragen“) → Gegner „Bestätigen ✓“
  oder „Einspruch“ → Streitfall entscheidet Admin („Streitfälle &
  Korrekturen“). Status „Wartet auf Bestätigung“ / „Bestätigt ✓“ /
  „Streitfall“.

**iOS:** zurückstellen. Gehört, falls es kommt, in den Turnier-Hub.

---

## 15. RITMO DNA CUP (`DnaCupScreen`, src/App.jsx:19784) — [VERSTECKT]

Event-Modul für einen Abend (18.07.2026, RITMO × Padel Haus, 22 Spieler,
3 Courts). Einstieg wäre die Hub-Karte „RITMO DNA CUP“ / „Event-Modus
18.07. — Zugang nur mit PIN.“ (src/App.jsx:20729, mit `false&&`
ausgeblendet); Route `dnacup`, Ausgang → `tournament-hub`. Logik in
`src/dnaCup.js`.

- **Kiosk-PIN** `CUP_PIN` = „1862“ für Eintritt, Austritt, Admin und
  Court-Wechsel (`CupPinPad`: eigenes Ziffernfeld, 4 Punkte, Schütteln bei
  Fehler). Titel/Texte: „Zugang“ / „PIN eingeben, um den DNA Cup zu
  öffnen.“, „Cup verlassen“ / „PIN eingeben, um den DNA Cup zu schließen.“,
  „Admin“ / „PIN eingeben, um den Admin-Bereich zu öffnen.“
- Kachel-Home (`CupHome`): „RITMO × Padel Haus, 18.07.2026“, „RITMO **DNA
  CUP**“, Phasen-Pille; Sync-Zeile („Cloud-Sync aktiv, Code X“ / „Cloud-Sync
  aus — nur dieses Gerät“ / „Cloud-Sync gestört — Änderungen werden
  nachgereicht“); vier Kacheln: „Admin“ (Turnier steuern & verwalten),
  „Tickets“ (Check-in & Einlass), „Center Screen“ (Diashow, Leaderboard,
  Phase), „Court Screen“ (Court wählen, Punkte, Zeit).
- Phasen: Gruppenphase (6 Runden à 10 Min, fester Spielplan) → KO (Rang
  3–14) → Halbfinals (DNA Bo3, Courage Punkte) → Finals.
- Daten: `ritmo_dnacup_state`, `ritmo_dnacup_sync`; Mehrgeräte-Sync über
  `ritmo_sessions` (Realtime + Abfrage alle 5 s, Mutator-Queue mit
  Merge-Write).

**iOS:** nicht in die erste Fassung. Wenn doch: als iPad-Kiosk-App
(Guided Access statt eigener PIN-Logik).

---

## 16. Turnier und Bibel — nur Verweise

| Screen | Route | Doku |
|---|---|---|
| Turnier-Bereich (`TournamentHub`, 20689): „Turnier starten“ / „Americano oder Mexicano — du bist Host.“, „Turnier beitreten“ / „Mit PIN oder QR-Code.“, Schnellstarts | `tournament-hub` | 06b |
| Assistent + Konfigurator (`TournamentWizard`, `TournamentSetup`) | `tournament-setup` | 06b |
| Online-Lobby (`OnlineTournamentLobby`, 11020) | `online-lobby` | 06b |
| Laufendes Turnier (`TournamentPlay`) | `tournament-play` | 06b |
| Endstand (`TournamentLeaderboard`) | `tournament-leaderboard` | 06b |
| Beitreten + Teilnehmeransicht (`JoinTournament`, 12595) | `remote` | 06b |
| Bildschirm-Anzeige (`TournamentDisplay`) | `?display=PIN` | 06b |
| Bibel-Hub (`RitmoBibel`, 20804): Regelwerk, Journey, (Taktik-Board), App-FAQ | `ritmo-bibel` | 08 |
| Regelwerk | `rules` → `rules-overview`, `rules-*` | 08 |
| Journey, Spielstile, Simulator | `journey` → `journey-overview`, `journey-*`, `journey-spielstile`, `journey-spielstil-*`, `style-sim` | 08 |
| App-FAQ | `app-faq` | 08 |
| Taktik-Board (`TACTICS_ON=false`) | `tactics` | 08 |

---

## 17. Anhang: Zustände je Screen auf einen Blick

| Screen | Leer | Laden | Fehler | Offline |
|---|---|---|---|---|
| Splash | — | Netz-Balken | Video läuft nicht → endet nach 2,4 s | Foto statt Video, endet früh |
| Login/Register | — | Knopf „…“ / „Sende…“ | Fehlerbox rot | Netzfehler in Fehlerbox |
| Verify | — | pulsierender Punkt | — | wartet weiter |
| Home | Sätze unter „Events“ / „Deine Spiele“ | — | — | alles lokal |
| Live | Platzhalter-Karten | „PDF wird erstellt …“ | Teilen: Zwischenablage | alles lokal |
| Profil | „Noch nicht bestimmt …“ | — | — | lokale Statistik |
| Match-Verlauf | „Noch keine Matches …“ | — | — | lokales Log |
| Post | zwei leere Zustände | — | — | — |
| Einstellungen-Unterseiten | — | Knopf grau/gedimmt | `SettingsFlash` rot | E-Mail „—“ (Sicherheit) |
| Konto löschen | — | „Wird gelöscht …“ | roter Text | scheitert mit Meldung |
| Single Match | — | — | — | vollständig offline |

**Persistenz-Schlüssel dieser Screens** (Details 02): `ritmo_logged_in`,
`ritmo_onboarded`, `ritmo_welcome_seen`, `ritmo_skip_intro`,
`ritmo_login_throttle`, `ritmo_pending_email`, `ritmo_dev_user` (nur DEV),
`ritmo_profile`, `ritmo_level_log`, `ritmo_whatsnew`, `ritmo_cfg`,
`ritmo_bo3`, `ritmo_am`, `ritmo_tourneys`, `ritmo_trash`, `ritmo_joined`,
`ritmo_input`, `ritmo_voice`, `ritmo_voice_url`, `ritmo_ring`,
`ritmo_tablet`, `ritmo_theme`, `ritmo_rules3d`, `ritmo_notify`,
`ritmo_rules_read`, `ritmo_journey_read`, `ritmo_liga_*`, `ritmo_dnacup_*`.
