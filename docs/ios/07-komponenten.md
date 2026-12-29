# 07 · Komponenten

Jede wiederverwendbare UI-Komponente der Web-App, mit Maßen, Farben,
Schriften, Zuständen, Gesten, Barrierefreiheit und einem konkreten
SwiftUI-Bauvorschlag. Tokens (`o`, `t1`, `glassLine`, `GLASS`,
`HEAD_SERIF`, Kurven) sind in [05-design-system.md](05-design-system.md)
definiert und werden hier nur benannt. Alle Maße in pt (1 CSS-px = 1 pt).
Die Quellen (`src/App.jsx:zeile`) beziehen sich auf den Commit, mit dem
diese Doku eingecheckt wurde.

**Aufbau jedes Eintrags:** Zweck · Aufbau · Zustände · Gesten ·
Barrierefreiheit · Quelle · SwiftUI.

**Grundsätze für alle Komponenten**

- Zustand liegt nicht in der Komponente, sondern im Store (siehe
  [01](01-architektur.md)). Komponenten bekommen Werte und Closures, wie im
  Web per Props.
- Einen Web-Baustein, der an zwei Stellen dieselbe Aufgabe hat, gibt es
  auf iOS auch nur einmal (Spielerliste im Assistenten und im Formular,
  `MinuteRuler` im Formular und im Assistenten, `MatchSlotGrid` beim Host
  und beim Teilnehmer). Wer einen ändert, ändert beide Wege.
- `aria-label` → `.accessibilityLabel`, `aria-pressed`/gewählt →
  `.accessibilityAddTraits(.isSelected)`, `role="switch"` → `Toggle`,
  `role="slider"` → `.accessibilityAdjustableAction`, `aria-hidden` →
  `.accessibilityHidden(true)`, `aria-expanded` →
  `.accessibilityValue(offen ? "aufgeklappt" : "zugeklappt")`,
  `role="img"` + Label → `.accessibilityElement(children: .ignore)` +
  Label + `.accessibilityAddTraits(.isImage)`.
- Haptik nach der Zuordnung in 05, Abschnitt 6.4.
- Trefferflächen mindestens 44 × 44 (`.contentShape`), auch wo die Optik
  kleiner ist.

Inhalt:

1. [Rahmen und Navigation](#1-rahmen-und-navigation)
2. [Flächen, Knöpfe, Auswahl](#2-flächen-knöpfe-auswahl)
3. [Sheets, Dialoge, Toast](#3-sheets-dialoge-toast)
4. [Spieler und Teams](#4-spieler-und-teams)
5. [Eingabe-Bausteine](#5-eingabe-bausteine)
6. [Courts und Matches](#6-courts-und-matches)
7. [Tabellen und Turnierlisten](#7-tabellen-und-turnierlisten)
8. [Listen-Gesten](#8-listen-gesten)
9. [Profil, Home, Hub](#9-profil-home-hub)
10. [Bibel: Inhaltsverzeichnis, Blättern, Textbausteine](#10-bibel-inhaltsverzeichnis-blättern-textbausteine)
11. [Effekte und Animationen](#11-effekte-und-animationen)
12. [Anmeldeseiten und Onboarding](#12-anmeldeseiten-und-onboarding)

---

## 1. Rahmen und Navigation

### 1.1 `PhotoBackdrop` und `PHOTO_ROOT`

- **Zweck:** das Foto der Startseite unter fast jedem Screen, gedimmt nach
  Arbeit. Vollständig spezifiziert in 05, Abschnitt 5.1 (Verlauf,
  `dim` je Screen).
- **Aufbau:** `position:fixed`, `zIndex:-1`, Bild `cover` bei 50 % / 30 %,
  Verlauf 180° `.42 / .18 @34 % / .28 @70 % / .62`, dann `rgba(0,0,0,dim)`.
  Attribut `data-photo-backdrop` (für den Liquid-Glass-Klon-Weg),
  `aria-hidden`. Der Screen-Rahmen trägt `PHOTO_ROOT` =
  `{background: bg, isolation: isolate}`.
- **Zustände:** keine; `dim` ist ein Parameter.
- **Quelle:** `App.jsx:2473–2502`.
- **SwiftUI:** `PhotoBackdrop(dim:)` aus 05 als `.background { }` des
  Screens, `.ignoresSafeArea()`. Es scrollt nicht mit und blendet beim
  Screenwechsel nicht mit ein. Liegt bei Navigation unter dem
  `NavigationStack`.

### 1.2 `ScreenHeader`

- **Zweck:** der eine Kopf aller Screens: Schriftzug → Ressort →
  Schlagzeile → orange Haarlinie → Standfirst.
- **Aufbau** (`pad` = 24 Abstand nach unten):
  - Container: Padding `0 9 pad`; Schriftzug-Zeile `minHeight 40`,
    `ritmo-lettering.png` Breite 150, `marginLeft 2`; rechts optional `right`
    (Knopf).
  - Ressort (`kicker`): Centauri 11, `letterSpacing 3`, `o`, `marginTop 18`,
    `marginLeft 13`.
  - Titel: `HEAD_SERIF` in `titleFs` (Vorgabe 38), `lineHeight 1.08`,
    `marginLeft 13`; `marginTop` 9 mit Ressort, 8 wenn `titleFs < 38`, sonst
    16. `ellipsis`: einzeilig mit „…“.
  - Haarlinie (`rule`, Vorgabe an): 34 × 1, Radius 1,
    `linear-gradient(90deg, o, transparent)`, `marginTop 12`.
  - Standfirst (`subtitle`): Space Grotesk 15, `t2`, kursiv
    (`subtitleItalic`, Vorgabe an), `lineHeight 1.45`, `marginTop` 10 (mit
    Linie) bzw. 6, Schatten `0 1 8 rgba(0,0,0,.45)`.
- **Varianten:** `rule={false}`, wo Höhe knapp ist (laufendes Turnier,
  `titleFs 28`). `subtitleItalic={false}`, wenn die Unterzeile eine
  **Statuszeile** ist („Americano | Runde 4 | Bis 21:00 Uhr“): Kursive
  gehört zu Prosa, das hier sind drei getrennte Angaben mit senkrechten
  Strichen.
- **Begründung:** Texte stehen auf 9 + 13 = 22 pt (Seitenrand). Der Kopf
  beginnt bei `safeTop + 18`, damit der Schriftzug auf allen Tabs auf Höhe
  der Startseite steht und beim Tab-Wechsel nichts springt.
- **Barrierefreiheit:** Titel `.accessibilityAddTraits(.isHeader)`;
  Schriftzug `.accessibilityLabel("RITMO")`; Haarlinie versteckt.
- **Quelle:** `App.jsx:2505–2561`.
- **SwiftUI:**

```swift
struct ScreenHeader<Right: View>: View {
  var kicker: String?; var title: String; var subtitle: String?
  var rule = true; var titleSize: CGFloat = 38; var subtitleItalic = true
  @ViewBuilder var right: () -> Right
  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack { Image("ritmo-lettering").resizable().scaledToFit().frame(width: 150)
                 .accessibilityLabel("RITMO"); Spacer(); right() }
        .frame(minHeight: 40).padding(.leading, 2)
      Group {
        if let kicker { Text(kicker.uppercased()).kicker(11, spacing: 3).padding(.top, 18) }
        Text(title).modifier(HeadSerif(size: titleSize)).lineSpacing(titleSize * 0.08)
          .padding(.top, kicker != nil ? 9 : (titleSize < 38 ? 8 : 16))
          .accessibilityAddTraits(.isHeader)
        if rule { LinearGradient(colors: [.ritmo.o, .clear], startPoint: .leading, endPoint: .trailing)
                    .frame(width: 34, height: 1).padding(.top, 12).accessibilityHidden(true) }
        if let subtitle { Text(subtitle).sg(15).italic(subtitleItalic).foregroundStyle(.ritmo.t2)
                    .padding(.top, rule ? 10 : 6) }
      }.padding(.leading, 13)
    }
    .padding(.horizontal, 9).padding(.bottom, 24)
  }
}
```

Nicht die `navigationTitle` des Systems verwenden: der Kopf scrollt mit
dem Inhalt und hat eine eigene Typografie. Die Systemleiste oben ausblenden
(`.toolbar(.hidden, for: .navigationBar)`).

### 1.3 `SectionRule`

- **Zweck:** Abschnittsüberschrift im Inhalt.
- **Aufbau:** `marginTop 30`, `marginBottom 16`, seitlich `mx` (Vorgabe 0);
  Zeile `minHeight 28`, Label `HEAD_SERIF` 25, `letterSpacing -.3`,
  `lineHeight 1.1`; rechts optional `trailing` (Aktion, z. B. „Alle ›“);
  darunter Haarlinie 1 pt `glassSep`, volle Breite, `marginTop 10`.
- **Begründung:** Die Linie steht unter der Zeile, nicht daneben. Inline
  schrumpfte sie zum Stummel, sobald das Label lang war und eine Aktion
  danebenstand. Bis zum Home-Redesign war das Label Centauri.
- **Barrierefreiheit:** Label `.isHeader`.
- **Quelle:** `App.jsx:2563–2583`.
- **SwiftUI:** `VStack(spacing: 10) { HStack { Text(label).modifier(HeadSerif(size: 25, tracking: -0.3)); Spacer(); trailing }.frame(minHeight: 28); Rectangle().fill(.ritmo.glassSep).frame(height: 1) }.padding(.top, 30).padding(.bottom, 16)`.

### 1.4 `KeepTab` → System-`TabView`

- **Zweck:** Home, Profil, Live, Suche und Bibel bleiben nach dem ersten
  Besuch gebaut (Scrollposition, dekodierte Bilder, kein neues Einblenden).
  Im Web schaltet `KeepTab` nur `visibility` um, absolut im `#root`.
- **Quelle:** `App.jsx:2612–2628`.
- **SwiftUI:** Eine `TabView` mit fünf `Tab`s tut genau das. Tabs werden
  beim ersten Besuch gebaut und bleiben erhalten. Beim Abmelden die ganze
  `TabView` durch die Auth-Welt ersetzen (im Web `alive={loggedIn}`).
  Achtung, gilt auch in SwiftUI: ein gehaltener Tab rendert mit, wenn sich
  geteilter State ändert. Teure Timer in Tabs an `.onAppear`/
  `.onDisappear` bzw. `scenePhase` koppeln.

### 1.5 `TabBar` (Tab-Leiste wie iOS 26) mit `navStore` und `navPillBus`

- **Zweck:** Hauptnavigation. Nachgebaut ist das **Verhalten** der
  iOS-26-Leiste. Auf iOS wird sie **nicht** nachgebaut, sondern ist die
  System-`TabView`. Die Web-Spezifikation steht hier, damit man das
  Ergebnis vergleichen kann.
- **Aufbau Web:**
  - Kapsel mit Home, Profil, Live, Bibel; rechts daneben ein eigener
    Suchkreis. Höhe 62 (`NAV_H`), Abstand unten `safeBottom × .5 + 8`, Rand
    seitlich 14, Lücke Kapsel ↔ Kreis 10, `maxWidth 400`, Innenrand der
    Kapsel 4.
  - Glyphen 24 (Live: `PadelRacketIcon`), Labels Space Grotesk 10 / 600.
  - Gewählter Tab: Symbol **und** Label orange, Glyph mit 1,75 Strich auf
    `.liquid-pill` (Weiß 13 %); andere weiß.
  - Suchkreis 62, aktiv mit innerem Kreis (Inset 4, Weiß 14 %).
  - Material: Liquid Glass (r 31, bezel 20, scale 50) + `.lg-rim` +
    `.lg-spec`.
- **Gesten:** Finger auflegen macht eine Linse (Kapsel `scale 1.16`,
  Weiß 20 %, Schatten `0 10 28 .35`). Sie folgt dem Finger über die Tabs in
  110 ms, mit Haptik je Tab (`buzz 4`). Beim Loslassen schnappt sie mit
  `(.3,1.32,.42,1)` in 520 ms auf den Tab darunter (`buzz 6`). Ein Tipp ist
  dieselbe Geste ohne Ziehen. Das Licht der Kante wandert mit
  (`--lg-a = 150° + f·130°`).
- **Einklappen** (`navStore`, `App.jsx:2655–2688`), ohne Timer:
  - Scroll nach unten um mehr als 6 pt am Stück ab `y > 64`: einklappen.
  - Zurückscrollen (d < −8): aufklappen. Ganz oben (`y < 24`), Tipp auf den
    Kreis oder Tab-Tipp: ebenfalls aufklappen.
  - Eingeklappt steht ein Kreis 52 (`NAV_MINI`) links mit dem Symbol des
    **aktiven** Tabs in Orange; der Suchkreis bleibt rechts.
  - Zu: 280 ms `(.4,0,.6,1)`, auf: 460 ms `ease-out-soft`, beides zur
    linken Kante hin (Ursprung 26 pt / Mitte).
  - Ein Zustand für alle Leisten.
- **Kapsel über den Screenwechsel** (`navPillBus`): Die Leiste des Ziels
  startet an der Lage der alten Kapsel und fährt per Feder an ihren Platz.
  Alle anderen Leisten setzen ihre Kapsel still zurück.
- **Barrierefreiheit:** Tabs als Knöpfe mit `aria-label` = Tab-Name,
  `aria-current`.
- **Quelle:** `App.jsx:2630–2924`.
- **SwiftUI (iOS 26):**

```swift
TabView(selection: $tab) {
  Tab("Home",   image: "tab.home",   value: .home)   { HomeView() }
  Tab("Profil", image: "tab.profil", value: .profil) { ProfileView() }
  Tab("Live",   image: "tab.racket", value: .live)   { LiveView() }
  Tab("Bibel",  image: "tab.bibel",  value: .bibel)  { BibleView() }
  Tab(value: .suche, role: .search) { SearchView() }
}
.tint(.ritmo.o)
.tabBarMinimizeBehavior(.onScrollDown)
```

Tab-Glyphen als Custom SF Symbols aus den LineIcon-Pfaden
(`home`, `profil`, `bibel`, `suche`) und `PadelRacketIcon` exportieren. Die
Tab-Leiste verlangt Symbol-Bilder; die aktive Variante mit 1,75 Strich als
zweites Gewicht. Unter iOS 26: dieselbe `TabView` ohne Minimize. In
Screens, die die Knopfleiste tragen (`MatchBar`), die Tab-Leiste
ausblenden: `.toolbar(.hidden, for: .tabBar)`.

### 1.6 `BarBlur`

- **Zweck:** sanftes Abdunkeln unter Tab- und Knopfleiste, kein Blur.
- **Aufbau:** Höhe `safeBottom + 104`; Verlauf transparent → `.12 @60 %`
  → `.24`; Maske transparent → schwarz @55 %; `zIndex 4`.
- **Quelle:** `App.jsx:2640`, `theme.js:1155–1165`.
- **SwiftUI:** iOS 26 `.scrollEdgeEffectStyle(.soft, for: .bottom)`; sonst
  `LinearGradient` als `.overlay(alignment: .bottom)` mit
  `.allowsHitTesting(false)`.

### 1.7 `MatchBar` (Knopfleiste der Unterseiten)

- **Zweck:** ersetzt die Tab-Leiste auf allen Arbeits-Screens: links Home,
  rechts ein bis fünf runde Knöpfe, optional in der Mitte Pillen
  (Platzkarte, Pause).
- **Aufbau:**
  - Reihe auf `NAV_H` 62 Höhe, gleiche Mittellinie wie die Tab-Leiste;
    Rand seitlich 24, Lücke 10.
  - Knopf (FAB): 48 rund, Liquid Glass (bezel 14, scale 34), Glyph 20–22
    weiß; `fab:true` = orange gefüllter Kreis mit schwarzem Glyph (Weiter).
    Disabled Deckkraft .5.
  - **Home** links: LineIcon `home` 20, Label „Zurück zur Startseite“.
    Blendet aus (`homeHidden`), solange das Fach offen oder die Platzkarte
    offen ist.
  - **`hidden`:** Breite 0, `marginLeft -10` (schluckt die Lücke),
    `scale .55`, Deckkraft 0. Ein Knopf, der einfach aus dem Array
    verschwindet, lässt die Reihe springen.
  - **Mitte** (`center`, einzeln oder Array): Pille 48 hoch, Padding 0 18,
    Glyph + Label Space Grotesk 14 / 700. Aktiv (offen) weiß gefüllt mit
    schwarzer Schrift, ohne Glas. `compact`: nur Glyph (Kreis 48), sobald
    rechts der Weiter-Pfeil steht. Badge: Kreis 18, `blue`, weiß 11 / 700
    (Zahl der Pausierenden).
  - **Werkzeug-Fach** (`rightButtons`-Eintrag mit `items`): eine Kapsel,
    rechts verankert, absolut über der Reihe (48er Platzhalter in der
    Reihe).
    - Geschlossen exakt der 48er-Kreis des Schalters, offen
      `48 + 8 + n·48 + (n−1)·8 + 6` breit (Innenrand 6, Lücke 8; bei vier
      Werkzeugen 278).
    - Der Schalter liegt mit in der Kapsel, ganz rechts, Glyph `werkzeuge`
      dreht offen 45° (vier Kacheln → Raute).
    - Werkzeuge im Fach ohne eigenes Glas (`plain`, Hintergrund
      ausdrücklich transparent).
    - Auf: Breite 440 ms `(.22,1.08,.36,1)`. Zu: 280 ms `(.4,0,.2,1)`.
    - Werkzeuge kommen unter dem Schalter hervor
      (`translateX 14 scale .6 → 0 / 1`): Deckkraft 240 ms, Bewegung 340 ms,
      gestaffelt 38 ms je Position von innen nach außen, beim Schließen
      äußerster zuerst. Die Kapsel schneidet ab (`overflow hidden`).
    - Fährt nach **4,5 s** von selbst ein; jeder Griff hinein schließt es.
    - Der Live-Punkt (orange) wandert auf den Schalter, solange das Fach zu
      ist.
- **Grenzen:** fünf Knöpfe + Home = 328 von 342 pt bei 390. Ein sechster
  passt nicht; deshalb liegt die Kapsel über der Reihe statt in ihr.
- **Barrierefreiheit:** jeder Knopf mit Label; Fach-Schalter
  `aria-expanded`.
- **Quelle:** `App.jsx:2925–3238` (Fach-Zustand und 4,5-s-Timer leben in
  `TournamentPlay`).
- **SwiftUI:**

```swift
struct MatchBar: View {
  var onHome: () -> Void; var homeHidden = false
  var center: [BarPill] = []; var right: [BarButton] = []; var tray: Tray? = nil
  @Namespace private var ns
  var body: some View {
    GlassEffectContainer(spacing: 10) {           // iOS 26; darunter HStack + .ritmoGlass
      HStack(spacing: 10) {
        CircleGlassButton(icon: .home, label: "Zurück zur Startseite", action: onHome)
          .opacity(homeHidden ? 0 : 1)
        Spacer(minLength: 0)
        ForEach(center) { PillGlassButton($0) }
        Spacer(minLength: 0)
        ForEach(right) { CircleGlassButton($0) }
        if let tray { ToolTray(tray: tray, ns: ns) }   // Kapsel mit animierter Breite
      }
      .padding(.horizontal, 24).frame(height: 62)
    }
    .padding(.bottom, Spacing.barBottom(safeBottom))
  }
}
```

`ToolTray`: ein `ZStack(alignment: .trailing)` mit
`Capsule().frame(width: open ? 278 : 48)` als Glas und einem `HStack` der
Werkzeuge mit `.transition(.offset(x: 14).combined(with: .scale(0.6)).combined(with: .opacity))`
und `.animation(.timingCurve(0.22,1.08,0.36,1,duration:0.44).delay(0.038 * Double(i)))`.
Auf iOS 26 alternativ `glassEffectID` + Morph. Der 4,5-s-Timer ist ein
`Task.sleep` im Store, beim Öffnen gestartet und bei jeder Aktion
abgebrochen. Die Leiste liegt per `.safeAreaInset(edge: .bottom)` über dem
Inhalt; der Inhalt scrollt darunter durch.

### 1.8 `GlassCircle`

- **Zweck:** runder Liquid-Glass-Knopf auf Foto (Home: Match/Turnier 56,
  Glocke/Menü im Kopf, Spielen-Knöpfe).
- **Aufbau:** Größe Vorgabe 54, Schatten `0 6 18 rgba(0,0,0,.22)`, Inhalt
  weiß; Liquid Glass bezel `size × .26`, scale `size × .55`. Auf Home
  steht unter dem Kreis das Label in Times fett 22 mit Schatten
  `0 2 10 .5`, Abstand 10.
- **Zustände:** gedrückt = Systemskalierung .965.
- **Barrierefreiheit:** `aria-label` Pflicht (nur Glyph).
- **Quelle:** `App.jsx:4851–4863`, Home-Nutzung `:4956`.
- **SwiftUI:** `Button(action:) { LineIcon(...) }.frame(width: s, height: s).ritmoGlass(in: Circle()).shadow(color: .black.opacity(0.22), radius: 9, y: 6).accessibilityLabel(label)`.

---

## 2. Flächen, Knöpfe, Auswahl

### 2.1 Glaskarte (`GLASS`)

- **Zweck:** Material jeder Inhaltskarte. Spezifikation in 05, 4.1
  (`rgba(255,255,255,.06)`, Rand 1 pt Weiß 22 %, zwei Schatten, kein Blur).
- **Gedrückt** (antippbare Karten): Grund `glassHi` in `onPointerDown`,
  zurück beim Loslassen. **Gewählt:** Rand 1,5 `o` + Schein `oGlow`
  zusätzlich zu den Schatten.
- **Radien:** 16 Settings · 18 Teamkarte · 20 Standard · 22
  Assistent-Kacheln · 24 Court-Karte · 26 Live-Karte/Pause-Dialog.
- **Quelle:** `App.jsx:2474`.
- **SwiftUI:** `GlassCard`-Modifier aus 05. Antippbar über einen
  `ButtonStyle`, der bei `isPressed` den Grund auf `glassHi` setzt und
  `scale .965` macht.

### 2.2 Knopf-Familie

Alle Knöpfe drücken auf `scale .965` (90 ms rein, 420 ms
`ease-out-soft` zurück), disabled Deckkraft .55.

| Art | Aufbau | Wo | SwiftUI-`ButtonStyle` |
|---|---|---|---|
| **Hauptweg breit** | Pille, Padding 14 × 16, `o`, Text schwarz 16 / 700, oft mit „ ›“ | Bestätigen auf der Court-Karte, `Match starten`, `Turnier starten ›` | `.ritmoPrimary` |
| **Hauptweg leer** | wie oben, Grund `glassHi`, Text `t3` | „Regler ziehen, um einzutragen“ | `.ritmoPrimary` + `.disabled` |
| **Kontur** | Pille, Rand 1 pt `glassLine`, transparent, Text `t1` 16 / 700 | „✓ 14 : 7 bestätigt · ändern“, Auth „Anmelden“ | `.ritmoOutline` |
| **Weiß** | Pille, `t1`, Text schwarz 16 / 500 | Auth-Hauptweg (`AUTH_BTN`), „Alles klar“, QR-Scan | `.ritmoWhite` |
| **Sheet „Fertig“** | Radius 13, Padding 13, `o`, schwarz 14.5 / 700, voll breit, klebt unten | `QuickSheet` | `.ritmoSheetDone` |
| **Modal-Paar** | `flex 1`, Padding 12, Radius 13: links `card2` + Rand `border`, `t1` 16 / 600; rechts `o` + schwarz 16 / 800 bzw. destruktiv `rgba(232,69,69,.18)` + Rand `r` + Text `r` | `PointsEditModal`, `ResetModal` | `.ritmoModalSecondary/Primary/Destructive` |
| **Rollen-Kreis** | Kreis 58, Füllung gelb/blau/orange/rot, Glyph schwarz bzw. weiß; darunter Label weiß 12.5 / 700 | Beenden-Sheet | eigene View (7.5) |
| **Auswahl-Pille** | Pille, gewählt `t1` mit schwarzer Schrift, sonst Glas mit `t1`-Schrift | Modus, Format, Sieger-Modus, Pausen-Modus, Rundenpriorität | `.ritmoChoicePill(selected:)` |
| **Weiter-Pille in Karten** | Padding 9 × 16, `o`, schwarz 13 / 700 | Live-Karte „Weiter ›“ | Teil der Karte, kein eigener Knopf |
| **Stift-Knopf** | 30 × 30, Radius 9, `glassHi`, Rand `glassLine`, LineIcon `bearbeiten` 15 | Court-Karte (Aufstellung), Platzkarte (Anordnung), Schnellstart-Karte | `.ritmoIconSquare`, Trefferfläche 44 |
| **Fußzeile Assistent** | `‹ Zurück` Text gelb, `Weiter ›` orange Pille | Assistent, Onboarding | (12.2) |

### 2.3 Auswahlkarte mit Radio-Punkt (`obOpt`, `ObRadio`)

- **Zweck:** gewählte Option als Karte (Onboarding, Assistent:
  Wertung, Pausen, Formate).
- **Aufbau:** `GLASS`, Radius 16, Rand 1 pt `glassLine`; gewählt Rand `o` +
  Schatten `0 0 0 1px o, 0 6px 22px oGlow` zusätzlich. Übergang Rand/Schatten
  .2 s. Rechts `ObRadio`: Kreis 18, Rand 1,5 (`o` bzw. `glassLine`), gewählt
  innen Punkt 8 in `o` mit `dot-pop` (Überschwingen). Im Spielstil-Quiz
  trägt die Auswahl die Farbe des Stils statt Orange.
- **Begründung:** Haken statt Radio-Punkt sagten nur, was die Kontur schon
  sagt. Auf den Format-Kacheln steht an der Stelle der Modus-Glyph.
- **Barrierefreiheit:** `aria-pressed` → `.isSelected`; Gruppe mit
  `.accessibilityElement(children: .contain)`.
- **Quelle:** `App.jsx:1392–1402`.
- **SwiftUI:** `OptionCard(selected:color:) { content }` mit `GlassCard(selected:)`
  und einem `RadioDot(on:)`
  (`Circle().strokeBorder(...).overlay { if on { Circle().fill(color).frame(width: 8).transition(.scale) } }`).

### 2.4 `SettingsCard`, `SettingsSection`, `SettingsToggle`, `SettingsToggleRow`

- **SettingsCard** (Zeile zu einer Unterseite, `App.jsx:16612`): `GLASS`,
  Grund `glass`, Radius 20, Padding 15 × 16, Lücke 15. Links Icon-Kreis 42
  (`glassHi`, Rand `glassLine`), Titel Times 19 / 700, Beschreibung 12.5
  kursiv `t2` (`lineHeight 1.5`), rechts Chevron 18 `t3`. **Destruktiv:**
  Text/Icon `#FF6B6B`, Rand `rgba(232,69,69,.35)`, Grund
  `rgba(232,69,69,.10)`, gedrückt `.16`. Suchtreffer markiert per `Hl`
  (Gelb `#FFE600` auf Schwarz).
- **SettingsSection** (`:17071`): `GLASS`, Radius 16, Padding 18 18 6,
  Abstand unten 12; Eyebrow `HEAD_SERIF` 21, Abstand 8.
- **SettingsToggle** (`:17040`): 48 × 28, Radius 16, an `o`, aus
  `rgba(120,120,128,.32)`; Knopf 24, Farbe `bg`, Schatten `0 1 3 .3`,
  `left` 2 → 22, Übergang .25 s. `role="switch"`, `aria-checked`. Disabled
  Deckkraft .5.
- **SettingsToggleRow** (`:17056`): Padding 14 × 0, Lücke 12, Trenner oben
  1 pt `glassSep` (außer `first`); Titel 16 / 600 (`t3`, wenn disabled),
  Beschreibung 11 `t3`, `lineHeight 1.55`.
- **SwiftUI:** `SettingsSection` als `VStack` in `GlassCard(radius: 16)`;
  Toggle-Zeile mit **System-`Toggle`** und `.tint(.ritmo.o)` (Größe des
  Systems ist 51 × 31; das ist in Ordnung). `SettingsCard` als
  `NavigationLink` mit eigenem Label-Layout und `.buttonStyle(.ritmoGlassRow)`.

---

## 3. Sheets, Dialoge, Toast

### 3.1 Bottom-Sheet-Schale und `useSheetDrag`

- **Zweck:** alle Sheets (Quick-Sheets, Rundenverlauf, „mehr“, Papierkorb,
  Aufstellung, Screenshot-Scan, Beenden).
- **Aufbau:**
  - Overlay `rgba(0,0,0,.7)` + Blur 4, `fadeIn` 150 ms; Tipp daneben
    schließt.
  - Sheet `maxWidth 480`, Radius oben 20, Padding 16 18
    `safeBottom + 18`, `maxHeight` 82–88 vh.
  - Grund **zweilagig** (`card` über `bg`), sonst scheint der Inhalt
    dahinter durch (der orange Weiter-Knopf des Assistenten).
  - Griff 36 × 4, Radius 2, `border`.
  - Einfahren `.slide-up` 560 ms `ease-ios`. Im Web hängt das Sheet per
    Portal am Body (sonst schneidet der Stapelkontext des Assistenten es ab).
- **Geste** (`useSheetDrag`, `App.jsx:7766`):
  - Ob gezogen werden darf, entscheidet sich **beim Aufsetzen**: nur wenn
    der Inhalt ganz oben steht (`scrollTop ≤ 0`). Das gilt bis zum
    Loslassen.
  - Erste Bewegung über 6 pt entscheidet die Achse; waagerecht gibt den
    Drag ab.
  - Schließen ab `dy > 110`, sonst zurück in 420 ms `ease-ios`.
- **Begründung:** Vorher wurde mitten in der Geste neu angesetzt, sobald
  die Liste oben ankam. Wer in einer langen Liste nach oben wischte, zog
  das Sheet zu.
- **SwiftUI:** System-`.sheet` mit `.presentationDetents([.medium, .large])`
  bzw. `.presentationDetents([.height(h)])` für kurze, `.presentationDragIndicator(.visible)`,
  `.presentationCornerRadius(20)`,
  `.presentationBackground { ZStack { Color.ritmo.bg; Color.ritmo.card } }`.
  Das System verhält sich beim Ziehen aus einer ScrollView genau wie die
  Web-Regel. Kein eigener Drag-Code.

### 3.2 `QuickSheet` und `QuickStepper` (Schnellzugriff)

- **Zweck:** genau **einen** Wert stellen (Spieler, Courts, Zeitfenster,
  Rundendauer) aus der Kachelleiste des Konfigurators.
- **Aufbau QuickSheet** (`App.jsx:8242`): Sheet-Schale; nur das Ressort
  (Centauri 10, `letterSpacing 1.8`, `o`), darunter orange Haarlinie mit
  Deckkraft .5, **keine Überschrift** (bei einem Bedienelement sagt der
  Wert, worum es geht). Klebende Fußzeile mit „Fertig“ (Radius 13, `o`,
  zweilagiger Grund).
- **QuickStepper** (`:8227`): `CountControl` (5.1) plus Hinweiszeile.
  Deaktivierte Plus/Minus bleiben stehen, damit die Reihe nicht springt.
  Courts haben kein `onSet` und damit keine Skala.
- **Begründung:** Ein erster Entwurf zeigte die ganze Formular-Karte im
  Sheet. In der Hand war das ein zweites Formular im ersten.
- **SwiftUI:** `.sheet` mit `.presentationDetents([.height(320)])`, Inhalt
  `VStack { Kicker; CountControl(...) ; Spacer(); DoneButton }`.

### 3.3 Modal in der Mitte (`ResetModal`, `PointsEditModal`, Pause-Dialog)

- **Aufbau:** Overlay `rgba(0,0,0,.7)` + Blur 4 (Pause-Dialog `.55` + 6),
  zentriert, Padding 24. Karte `GLASS`, Radius 20 (Pause 26), Padding 22,
  `maxWidth 330–360`, Einblenden `.si` (scale .95 → 1, 420 ms
  `ease-out-soft`). Titel Times 24 / 700; Text `t2`/`t3` 12–13,
  `lineHeight 1.5`; Knopfpaar (2.2).
- **PointsEditModal** (`App.jsx:13254`): Name mit Farbpunkt 10, Hinweis
  „Punkte manuell setzen. Korrigiert den Gesamtwert; folgende Matches
  zählen normal weiter.“; Zahlenfeld `card2`, Rand 1,5 `o`, Radius 15,
  Padding 14, 24 / 700 zentriert, tabular, `autoFocus` mit Vollauswahl;
  Enter speichert. „Abbrechen“ / „Speichern“.
- **ResetModal** (`:6797`): zusätzlich Fragekasten (`card2`, Radius 13,
  Padding 14 × 16, 16 / 600); Bestätigen destruktiv.
- **Pause-Dialog** (in `TournamentPlay`, `:15603`, `role="dialog"`):
  Pause-Glyph 14 + `PAUSE` (Centauri 11, blau, `letterSpacing 2.4`) +
  „Runde n“, „Setzen aus.“ `HEAD_SERIF` 30, je Spieler `GlassOrb` +
  Name, darunter in Blau, was die Pause einbringt (nach `pauseMode`),
  „Alles klar“ als weiße Pille. Tipp daneben schließt.
- **SwiftUI:** eigener zentrierter Overlay-Container (nicht `.alert`, die
  Gestaltung weicht ab):
  `ZStack { Color.black.opacity(0.7).background(.ultraThinMaterial.opacity(0.3)).onTapGesture(close); card.transition(.scale(0.95).combined(with: .opacity)) }`,
  per `.fullScreenCover` mit `.presentationBackground(.clear)` oder als
  Overlay auf Root-Ebene. `TextField` mit `.keyboardType(.numberPad)` und
  `@FocusState` beim Erscheinen. Für reine Ja/Nein-Fragen ohne Gestaltung
  darf es `.confirmationDialog` sein.

### 3.4 Undo-Toast

- **Aufbau:** `.glass-bar`-Material (Card 46 %, Blur 28, Sättigung 170 %,
  Rand Weiß 12 %), Radius 16, unten `safeBottom + 86`, Text + oranger Knopf
  „Rückgängig“ (Radius 10). Fortschritt `undoShrink` über 5 s, danach weg.
- **Begründung:** Er deckt die nächsten Sekunden ab („falsch gewischt“),
  der Papierkorb den nächsten Morgen. Beide laufen über dieselbe
  Rückholung (`restoreTrash`).
- **Quelle:** `App.jsx:~24193`.
- **SwiftUI:** Overlay am Root mit `.transition(.move(edge: .bottom).combined(with: .opacity))`,
  `.background(.regularMaterial, in: .rect(cornerRadius: 16))`, Timer 5 s
  per `Task`; `.accessibilityAction(named: "Rückgängig")` und VoiceOver-
  Ankündigung `AccessibilityNotification.Announcement("Turnier gelöscht")`.

### 3.5 `PlayerScanSheet` (Namen aus Screenshot)

- **Zweck:** Namen per OCR aus Screenshots übernehmen (Assistent und
  Formular).
- **Aufbau:** Kopf wie Screen-Köpfe: Ressort „AUS SCREENSHOT“, Titel sagt
  den Zustand („Wird gelesen“, „12 Namen gefunden“), orange Haarlinie.
  - **Lesen:** Schritt, Bildzähler „Bild 2 von 3“, `LoadBar` mit `pct`; hier
    steht der Datenschutz-Satz (Verarbeitung nur auf dem Gerät).
  - **Liste:** Zähler + Sammelschalter (alle/keine), je Name eine Zeile:
    Haken-Kreis + Name auf einer Linie (Bild der späteren Spielerliste).
    Klebende Fußzeile „n übernehmen“.
  - **Fehler:** einzige Stelle mit Auswahlkarte „Bilder wählen“.
- **Wichtig:** Der Dateidialog geht im **Aufrufer** auf, nicht im Sheet
  (Nutzergeste). Das Sheet bekommt die Auswahl als `initialFiles` und
  startet direkt im Lesen.
- **Quelle:** `App.jsx:7888`.
- **SwiftUI:** `PhotosPicker(selection:maxSelectionCount: 10, matching: .screenshots)`
  im Aufrufer; danach `.sheet` mit der Auswahl. OCR mit Vision
  (`VNRecognizeTextRequest`, `recognitionLanguages: ["de-DE"]`), siehe
  [04](04-backend-und-dienste.md). Liste als `List` mit
  `.listStyle(.plain)`, Zeilen mit `Toggle` im Checkbox-Stil.

### 3.6 `LineupEditSheet` (Aufstellung eines Courts)

- **Zweck:** Spieler eines Courts tauschen (Stift auf der Court-Karte).
- **Aufbau:** Sheet-Schale, Titel „Aufstellung“ + Court-Name, vier Plätze
  (Team A / Team B) mit `GlassOrb` + Name. Tipp auf einen Platz, dann auf
  einen Spieler (auch aus Pause oder anderem Court) tauscht.
- **Quelle:** `App.jsx:13140`.
- **SwiftUI:** `.sheet` mit Zwei-Tipp-Auswahl wie bei `TeamRoster` (4.6).

---

## 4. Spieler und Teams

### 4.1 `GlassOrb` (Spieler als Glaskugel)

- **Zweck:** Spieler überall im Turnier, statt farbiger Kreise.
- **Aufbau:** Kreis `size` (Vorgabe 28; 52 im Raster, 38 auf der
  Court-Karte, 32 in Teamkarten); Grund `rgba(255,255,255,.07)`, Rand 1 pt
  Weiß 34 %, Schatten `0 3 10 rgba(0,0,0,.3)`. Darin `label`: die
  **Nummer** des Spielers (`pNum` = Position in der Turnierliste,
  `App.jsx:2348`); auf der Live-Karte die Initiale. Space Grotesk 700,
  `size × .42` (ein Zeichen) bzw. `× .36` (zwei und mehr), tabular, `t1`.
  **Eigene Kugel** (`ring`): zusätzlich `0 0 0 2px o, 0 4px 16px oGlow`.
- **Begründung:** farblos, kein Glanzpunkt (bei 30 pt las sich das als
  Plastikperle). Steht still: eine morphende Kontur lenkte vom Spielstand
  ab. Die Spielerfarbe ist aus dem Turnier verschwunden. `pNum` statt `id`,
  weil die id im Setup ein Zähler mit Lücken ist.
- **Barrierefreiheit:** versteckt, wenn der Name daneben steht; sonst
  Label = Name.
- **Quelle:** `App.jsx:2334–2347`.
- **SwiftUI:**

```swift
struct GlassOrb: View {
  var label: String?; var size: CGFloat = 28; var ring: Color? = nil
  var body: some View {
    Circle().fill(.white.opacity(0.07))
      .overlay(Circle().strokeBorder(.white.opacity(0.34), lineWidth: 1))
      .overlay { if let label { Text(label).font(RitmoFont.sans(size * (label.count > 1 ? 0.36 : 0.42), .bold))
                                  .monospacedDigit().foregroundStyle(.ritmo.t1) } }
      .frame(width: size, height: size)
      .shadow(color: .black.opacity(0.3), radius: 5, y: 3)
      .overlay { if let ring { Circle().stroke(ring, lineWidth: 2).padding(-2) } }
      .shadow(color: ring == nil ? .clear : Color.ritmo.oGlow, radius: 8, y: 4)
  }
}
```

### 4.2 `OrbStack`

- **Aufbau:** bis `max` (4) Kugeln überlappend, Abstand `−size × .3`, jede
  mit Initiale; dahinter „+n“ in 12.5 / 600 `t2`.
- **Quelle:** `App.jsx:2383`.
- **SwiftUI:** `HStack(spacing: -size * 0.3) { ForEach(...) { GlassOrb } ; Text("+\(n)") }`,
  zusammengefasst `.accessibilityLabel("\(count) Spieler")`.

### 4.3 `TeamBadge`

- **Zweck:** Team mit Foto oder Initialen (feste Teams).
- **Aufbau:** Kreis `size` (Vorgabe 40; im Raster `avatar × 1.4`), Foto
  `cover` oder `GlassOrb`-Optik mit Initialen beider Spieler.
- **Quelle:** `App.jsx:2374`; Daten über `teamInfo(tourney, playerId)` =
  `{name, photo, players, named}`.
- **SwiftUI:** `Image(uiImage:).resizable().scaledToFill().clipShape(Circle())`
  oder `GlassOrb(label: initials)`.

### 4.4 `GroupBtn` (Damen/Herren bzw. A/B neben dem Namen)

- **Aufbau:** Kreis 34. Gruppe A: `o` (♀ bzw. „A“), Gruppe B: `#0A84FF`
  (♂ bzw. „B“). Gefüllt soft (Farbe 16 %), Rand 1,5 in Farbe, Zeichen in
  Farbe 15 / 700. Tipp schaltet um (`buzz 5`).
- **Daten:** `player.group` `'A'` | `'B'`; neue Spieler bekommen
  abwechselnd A/B; mindestens zwei je Seite.
- **Barrierefreiheit:** Label „Gruppe: Dame“ / „Herr“ bzw. „Gruppe A/B“,
  Hint „Doppeltippen zum Wechseln“.
- **Quelle:** `App.jsx:9061`.
- **SwiftUI:** `Button { toggle } label: { Text(sym).foregroundStyle(c).frame(width: 34, height: 34).background(c.opacity(0.16), in: Circle()).overlay(Circle().strokeBorder(c, lineWidth: 1.5)) }`.

### 4.5 `MixOptions` (Mixed-Schalter, Gruppenmodus)

- **Zweck:** Mixed bei Americano und King of the Court; Gruppenmodus
  (`'gender'` | `'ab'`) bei Mixicano.
- **Aufbau:** Glaszeile mit Titel + Erklärung und Schalter 44 × 26 (Knopf
  22). Bei Mixicano zwei Auswahl-Pillen „Damen/Herren“ / „Gruppen A/B“.
- **Quelle:** `App.jsx:9076`; `MIXED_FORMATS = ['americano','kingofcourt']`
  (`:9055`).
- **SwiftUI:** `Toggle` + `Picker(.segmented)` bzw. Auswahl-Pillen.

### 4.6 `TeamRoster` (feste Teams als Karten)

- **Zweck:** Eingabe der Paare bei Team-Americano, Team-Mexicano, K.-o.
- **Aufbau** je Team eine Karte: `GLASS`, Radius 18.
  - Kopf: links `TeamPhotoPick` 56, daneben Teamname als Feld in Times
    fett 20 (Platzhalter „Anna & Ben“, max. 22 Zeichen `TEAM_NAME_MAX`),
    rechts × (ab mehr als 2 Teams).
  - Darunter zwei Spielerzeilen: `GlassOrb` 32 mit Nummer + Name auf einer
    Haarlinie (`glassLine`), Space Grotesk 16.
  - Darunter „+ Team“ (gestrichelte Glaskarte).
  - Ungerade Zahl: die letzte Karte zeigt „+ Partner“ statt des zweiten
    Namens, „+ Team“ ist solange weg.
- **Gesten:** **Tauschen**: Kugel antippen (oranger Ring), zweite Kugel
  antippen → Plätze tauschen, auch zwischen Teams (`buzz 8`). Zweiter Tipp
  auf dieselbe Kugel hebt auf. Wischen nach links entfernt das Team.
  Fly-in/-out (11.7).
- **Daten:** flache Spielerliste in Paaren (1+2, 3+4, …);
  `tourney.teams[k] = {name, photo}` je Paar-Position, nicht am Spieler.
  Tauscht man Spieler, bleibt der Name beim Team.
- **Quelle:** `App.jsx:8943–9054`.
- **SwiftUI:** `LazyVStack` aus `TeamCard`; Auswahl im Store
  (`selectedSeat: Int?`); `TextField` mit `.font(RitmoFont.serif(20, italic: false))`
  und `.onChange` auf 22 Zeichen gekappt. Kugel als Button mit
  `.accessibilityLabel("Spieler \(n), \(name). Zum Tauschen auswählen")`.

### 4.7 `TeamPhotoPick`

- **Aufbau:** Kreis 56, ohne Foto Glas mit LineIcon `kamera`, mit Foto
  `cover` + kleines × oben rechts. Dateidialog am `<label>`; das Foto läuft
  durch `processImageUpload` auf 320 pt (`TEAM_PHOTO_MAX`), JPEG, ohne
  EXIF.
- **Quelle:** `App.jsx:8919`.
- **SwiftUI:** `PhotosPicker(selection:matching: .images)`; das Bild mit
  `UIGraphicsImageRenderer` auf 320 pt verkleinern und als JPEG (0.82)
  speichern. Das entfernt EXIF/GPS (Sicherheitsregel aus CLAUDE.md).

---

## 5. Eingabe-Bausteine

### 5.1 `CountControl` (Zähler mit Skala)

- **Zweck:** Anzahl Spieler (4–32) bzw. Teams (2–16), im Assistenten
  (Schritt 2) und im Schnellzugriff.
- **Aufbau:**
  - Label Centauri 10, `letterSpacing 1.6`, `t3`.
  - Zahl Space Grotesk 52, Gewicht 700, `letterSpacing -1`, tabular.
  - Minus/Plus: rund 52 (`round`) bzw. 56 mit Radius 18, Glas.
  - **Skala** dahinter, links und rechts bis an den Bildschirmrand (`bleed` =
    Seitenrand des Containers, 18 bzw. 22): ein Strich je Wert im Abstand
    12 (`CC_STEP`), lang 2 × 30 alle 4 (`major`), sonst 1 × 18, ±40 Werte
    (`CC_SPAN`) sichtbar.
  - Mitte per Maske ausgeblendet. Werte jenseits min/max gedimmt; die Skala
    endet nicht.
- **Gesten:** Ziehen auf der Zeile schiebt die Skala (nach links = mehr,
  12 pt je Wert, Haptik je Wert, beim Loslassen schnappt sie ein);
  Plus/Minus für einzelne Schritte. `touch-action: pan-y` (senkrecht
  scrollt).
- **Begründung:** Kein Schiebemodus mit Daumen zwischen den Knöpfen. Das
  sah aus wie ein zweites Bedienelement.
- **Barrierefreiheit:** `role="slider"`, Pfeiltasten.
- **Quelle:** `App.jsx:8154–8226`.
- **SwiftUI:**

```swift
struct CountControl: View {
  @Binding var value: Int; let range: ClosedRange<Int>; var label: String; var bleed: CGFloat = 22
  @State private var dragStart: Int? = nil
  var body: some View {
    ZStack {
      TickScale(value: value, range: range, step: 12, major: 4)       // Canvas, volle Breite + bleed
        .mask(LinearGradient(stops: [.init(color: .black, location: 0), .init(color: .clear, location: 0.38),
                                     .init(color: .clear, location: 0.62), .init(color: .black, location: 1)],
                             startPoint: .leading, endPoint: .trailing))
        .padding(.horizontal, -bleed)
      HStack { StepButton(.minus) { set(value - 1) }; Spacer()
               VStack(spacing: 4) { Text(label.uppercased()).kicker(10, spacing: 1.6, color: .ritmo.t3)
                                    Text("\(value)").font(RitmoFont.sans(52, .bold)).tracking(-1).monospacedDigit() }
               Spacer(); StepButton(.plus) { set(value + 1) } }
    }
    .contentShape(Rectangle())
    .gesture(DragGesture(minimumDistance: 6).onChanged { g in
        let s = dragStart ?? value; dragStart = s
        set(s - Int((g.translation.width / 12).rounded())) }
      .onEnded { _ in dragStart = nil })
    .sensoryFeedback(.selection, trigger: value)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(label).accessibilityValue("\(value)")
    .accessibilityAdjustableAction { $0 == .increment ? set(value + 1) : set(value - 1) }
  }
  private func set(_ v: Int) { value = min(max(v, range.lowerBound), range.upperBound) }
}
```

Die `DragGesture` als `.simultaneousGesture` mit Achsenprüfung
(`abs(dx) > abs(dy)`), damit senkrechtes Scrollen der Seite bleibt.

### 5.2 `MinuteRuler` (Rundendauer)

- **Zweck:** Minuten mit Schnappraster, im Formular, im Assistenten
  („Runden & Regeln“) und im Single-Match-Timer (dort ohne Zeitzeile).
- **Aufbau** (Konstanten `RL_*`, `App.jsx:6951–6966`, aus einer Vorlage
  gemessen):
  - Rasterabstand 10 (`RL_STEP`), Strich 3 × 34 (`TICK_W`/`TICK_H`).
  - Beschriftung alle 5 Minuten, 16 pt (`LABEL_FS`), Zeilenhöhe 12, Abstand
    zum Strich 8.
  - Darunter Zeiger-Dreieck 13 × 11 (Abstand 7) und die Zeit `mm:00` in
    Space Grotesk 41 (`RL_TIME_FS`), `o`, `letterSpacing -.5`, Abstand 3.
  - Nicht gewählte Striche Deckkraft .4 (`RL_DIM`).
  - Ränder per **Maske** ausgeblendet (12 % → 88 %), nicht per Verlauf in
    `card` (halbtransparent, legte einen Schleier).
  - Bereich `min` 1 – `max` 60.
- **Gesten:** waagerechtes Scrollen mit Schnappen. Während des Wischens
  läuft der Wert nur nach innen (`onLive`), nach außen erst 110 ms nach dem
  letzten Scroll-Ereignis. Werte von außen werden übernommen, aber nicht
  innerhalb von 500 ms nach eigener Bewegung (sonst kämpfen Snap und
  Korrektur).
- **Begründung:** Zwei Wege zur selben Einstellung sollen nicht zwei
  Bedienungen sein. Der Assistent hatte früher ein −/+-Paar.
  `RL_TIME_FS` setzt auch die Ablesezeile der `TimeDial`.
- **Quelle:** `App.jsx:6968`.
- **SwiftUI:**

```swift
ScrollView(.horizontal, showsIndicators: false) {
  LazyHStack(spacing: 0) {
    ForEach(1...60, id: \.self) { m in RulerTick(m: m, selected: m == value).frame(width: 10) }
  }.scrollTargetLayout()
}
.scrollTargetBehavior(.viewAligned)
.contentMargins(.horizontal, (width - 10) / 2, for: .scrollContent)
.scrollPosition(id: $scrolledID, anchor: .center)
.onChange(of: scrolledID) { live = $0 }           // Anzeige sofort
.task(id: scrolledID) { try? await Task.sleep(for: .milliseconds(110)); value = scrolledID }
.mask(LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.12),
                             .init(color: .black, location: 0.88), .init(color: .clear, location: 1)],
                     startPoint: .leading, endPoint: .trailing))
.sensoryFeedback(.selection, trigger: live)
```

Barrierefreiheit: `.accessibilityAdjustableAction` ±1 Minute,
`.accessibilityValue("\(value) Minuten")`.

### 5.3 `TimeDial` (Zeitfenster)

- **Zweck:** Start- und Endzeit des Turniers (Assistent Schritt „Zeit“,
  Schnellzugriff „Zeit“).
- **Aufbau:** SVG `viewBox 340`, Ring Radius 126, Breite `min(70vw, 268)`;
  zwei Griffe (Start, Ende) auf dem Ring, 15-Minuten-Raster; die Dauer
  wird als Bogen in `o` gezeigt, Bereich 30–240 min. In der Mitte die
  Ablesung „18:00 – 21:00“ in 41 pt (`RL_TIME_FS`) und die Dauer.
- **Gesten:** Griff ziehen, Raster 15 min, Haptik je Rasterschritt.
- **Quelle:** `App.jsx:8611`.
- **SwiftUI:** `Canvas` + zwei Griff-Views auf dem Ring, `DragGesture` mit
  `atan2` → Minuten, auf 15 gerundet. Barrierefreiheit: zwei Elemente
  „Beginn“ / „Ende“ mit `accessibilityAdjustableAction` ±15 min.
  Alternative für Phase 1: zwei `DatePicker(.hourAndMinute)` mit
  `minuteInterval` 15 (per `UIDatePicker.appearance`), danach das Rad.

### 5.4 `PtsSlider` (Split-Regler für Punkte)

- **Zweck:** Punkte eines Teams auf der offenen Court-Karte; zwei Regler
  untereinander (Team A orange, Team B weiß) mit `NetStrip` dazwischen.
- **Aufbau** (`.pts-range`, `theme.js`):
  - Höhe 38; Leiste 7, Radius 4, gefüllt bis zur **Mitte des Daumens**
    (`calc(16px + f·(100% − 32px))`, Daumen wandert zwischen 16 und
    Breite − 16), Rest Weiß 20 %.
  - Daumen 32 weiß, Schatten `0 2 10 rgba(0,0,0,.4)`, Team A zusätzlich
    oranger Ring 3 (`ring`); gedrückt `scale 1.12`.
  - Striche darunter (Top 28): je Punkt 1 × 5, alle 5 und am Ende 1 × 9,
    Weiß 40 %; nur bis 60 Werte.
  - Bereich 0 bis `PT_MAX = max(scoreMax, 40)`.
  - Über jedem Regler: Centauri 10.5 „TEAM A“/„TEAM B“ (`t2`,
    `letterSpacing 2`) links, Zahl 17 / 400 rechts (Strich „–“ in `t3`,
    solange `null`).
  - Darunter „GESAMT“ + Summe 22 / 300 + „Punkte“ 12 `t3`.
  - Solange eine Seite `null` ist: Regler gedimmt (Deckkraft .55), Daumen
    auf 0.
- **Zustände:** offen; eingetragen; bestätigt (Regler `disabled`, Karte
  bleibt gleich hoch).
- **Regeln:** Ein Regler reicht zum Bestätigen, der andere zählt als 0.
  Einen Regler auf 0 kann man nicht „auf 0 ziehen“; 21:0 wäre sonst nur
  über Umwege möglich. Jeder Wert gibt `buzz(3)`.
- **Quelle:** `App.jsx:13302–13322`, Einsatz `:13527–13560`.
- **SwiftUI:** eigener Regler (System-`Slider` hat keine Striche und keinen
  Ring):

```swift
struct PtsSlider: View {
  @Binding var value: Int?; let max: Int; var color: Color; var ring = false; var label: String
  var body: some View {
    GeometryReader { g in
      let w = g.size.width, f = CGFloat(value ?? 0) / CGFloat(max), x = 16 + f * (w - 32)
      ZStack(alignment: .leading) {
        Capsule().fill(.white.opacity(0.2)).frame(height: 7)
        Capsule().fill(color).frame(width: x, height: 7)
        TickRow(count: max, major: 5).offset(y: 14)
        Circle().fill(.white).frame(width: 32, height: 32)
          .overlay(Circle().stroke(Color.ritmo.o, lineWidth: ring ? 3 : 0))
          .shadow(color: .black.opacity(0.4), radius: 5, y: 2)
          .position(x: x, y: 19)
      }
      .contentShape(Rectangle())
      .gesture(DragGesture(minimumDistance: 0).onChanged { v in
        let nf = ((v.location.x - 16) / (w - 32)).clamped(0, 1)
        value = Int((nf * CGFloat(max)).rounded()) })
    }
    .frame(height: 38).opacity(value == nil ? 0.55 : 1)
    .sensoryFeedback(.selection, trigger: value)
    .accessibilityElement().accessibilityLabel(label)
    .accessibilityValue(value.map { "\($0) Punkte" } ?? "nicht eingetragen")
    .accessibilityAdjustableAction { value = ($0 == .increment ? (value ?? 0) + 1 : (value ?? 0) - 1).clamped(0, max) }
  }
}
```

Die Geste muss senkrechtes Scrollen durchlassen (`.simultaneousGesture`
mit Achsenentscheidung nach 6 pt; im Web `touch-action: pan-y`).

### 5.5 `CourtFlip` (Doppel ↔ Einzel)

- **Aufbau:** 58 × 38, zeigt einen kleinen Court mit zwei bzw. einer
  Kugel je Seite; Tipp dreht (`scaleX`-Kartendreher) zwischen 2v2 und 1v1.
- **Quelle:** `App.jsx:8449`.
- **SwiftUI:** `Button` mit `.rotation3DEffect(.degrees(flipped ? 180 : 0), axis: (0,1,0))`,
  Label „Einzel-Court“ / „Doppel-Court“, `.isSelected`.

### 5.6 `CoverPicker` (Titelbild)

- **Aufbau:** Vorschau 16:9, Radius 20, Name darauf (Caslon 22, weiß,
  Verlauf unten); vier Motive als Kacheln 1:1, Radius 12 (`COVERS`:
  journeyhero, home-bg, regelwerkhero, splash-intro-poster), dazu eine
  Kachel „Eigenes Foto“ (Dateidialog am `<label>`); × entfernt. Eigene
  Fotos auf 800 pt (`COVER_MAX`), JPEG.
- **Sicherheit:** `coverSrc()` lässt nur bekannte Dateinamen oder
  JPEG-DataURLs durch.
- **Quelle:** `App.jsx:8840`.
- **SwiftUI:** `LazyVGrid(columns: 5)`, `PhotosPicker`, gespeicherte Datei
  im App-Container, im Modell nur Dateiname bzw. Asset-Name.

### 5.7 `KingCourtPicker` / `KingCourtWertung`

- **Zweck:** welcher Court der King Court ist (`tourney.kingCourt`), im
  Schritt „Wertung“ bzw. in der Sieger-Modus-Karte.
- **Aufbau:** Erklärtext („Es gewinnt das Team, das in der letzten Runde
  auf dem King Court gewinnt“) und je Court eine Auswahl-Pille mit
  Court-Name; die gewählte trägt „♛“ und die King-Plakette (Centauri 9.5,
  `o` auf `oSoft`, Rand `o`).
- **Quelle:** `App.jsx:9121–9158`.
- **SwiftUI:** `ScrollView(.horizontal) { HStack { ForEach(courts) { ChoicePill } } }`.

### 5.8 `CourtMap`, `CourtTile`, `CourtGlyph` (Platzkarte)

- **Zweck:** räumliche Anordnung der Courts (Raster 4 × 5,
  `courtLayout.js`), editierbar im Setup, als Übersicht im laufenden
  Turnier.
- **Aufbau:**
  - Raster `gap 6`.
  - Kachel (`CourtTile`): Radius 12, Glas, Glyph-Höhe 34 (Platzkarte im
    Turnier 64), darunter Name und Zustand („frei“ / „läuft“ / „fertig“).
    **Kein Spielstand**: auf 80 pt liest man „16:8“ eher raten als lesen.
    Aktiv: `oSoft` + Rand `o`; gedimmt Deckkraft .4.
  - `CourtGlyph`: Court von oben mit dem Seitenverhältnis 20 × 10 per
    `aspectRatio` (nicht verzerrt), Aufschlaglinien bei 6,95 m vom Netz,
    Strich in `o`; senkrecht/waagerecht je nach Ausrichtung.
  - „Drehen“-Knopf für den gewählten Court.
- **Gesten:** Setup ohne Drag. Erst den Platz antippen, dann das Zielfeld;
  ein belegtes Zielfeld **tauscht**. Auf 390 trifft ein Finger das Raster
  beim Ziehen nicht zuverlässig.
- **Im laufenden Turnier:** Mitte-Pille „Platzkarte“ öffnet ein Overlay
  über dem ganzen Screen (Foto `dim .5`): Ressort, „Die Anlage.“, große
  Kacheln, Pause-Leiste, Zählung (laufen / fertig / Pause), oben Stift und
  ×. Tipp auf einen Platz schließt und rollt die Court-Reihe dorthin.
- **Quelle:** `App.jsx:8496–8610`, Overlay `:15552`.
- **SwiftUI:** `Grid` (4 Spalten × 5 Zeilen) mit `GridRow`; `CourtGlyph`
  als `Shape` in `.aspectRatio(2, contentMode: .fit)` (bzw. 0.5). Auswahl
  per Zwei-Tipp im Store; Animation des Tauschs mit
  `matchedGeometryEffect(id: courtIndex)`. Overlay als `.fullScreenCover`
  mit `PhotoBackdrop(dim: 0.5)`.

---

## 6. Courts und Matches

### 6.1 `MatchSlotGrid` (ein Match, ein Bild)

- **Zweck:** die Standarddarstellung eines Matches: Team A links, Team B
  rechts, Netz dazwischen, zwei Reihen Spieler (eine bei Einzel oder
  festen Teams). Gleich beim Host (Court-Karte) und beim Teilnehmer.
- **Aufbau** (`App.jsx:12352–12500`):
  - Raster aus 5 Spalten: `1fr | innerA (auto oder 0) | netW | innerB | 1fr`.
    `netW` Vorgabe 32 (Court-Karte 48), ohne Netz-Inhalt 2.
  - Rahmen 1 pt `glassLine`, Radius 18, transparent.
  - Kopfzeile (`heads`): Centauri 8.5 „Team A“ / „Team B“, `t3`,
    `letterSpacing .6`, Padding oben 9, **über der Spielerspalte**,
    `nowrap`.
  - Spieler-Zelle: Padding `slotPad` (Vorgabe 14 × 6), Lücke 7, `GlassOrb`
    `avatar` (Vorgabe 52) mit Nummer, Name 13 / 600 einzeilig mit „…“.
    **Ich** (`meName`): Ring orange, Name orange 13 / 800, darunter „DU“
    9 / 800, `letterSpacing 1.6`.
  - Reihentrenner 1 pt `glassSep`.
  - Netz: senkrechte Linie 1,5 pt `t1` mit Deckkraft .32, über beide
    Reihen. Inhalte auf dem Netz (`net`, ein oder mehrere) unterbrechen die
    Linie mit 9-pt-Stücken dazwischen, statt dass ein Grund die Linie
    überdeckt (`card2` ist halbtransparent).
  - `innerA`/`innerB`: Inhalt an der Netzseite der eigenen Hälfte, über
    beide Reihen (Court-Karte: die Punkte).
  - Feste Teams (`teams`): je Seite eine Zelle mit `TeamBadge`
    (`avatar × 1.4`), Teamname Times fett 15 (12.5, wenn ein Wort länger
    als 8 Zeichen ist), bis 3 Zeilen mit Silbentrennung, darunter die
    Spieler 11.5 `t3`.
- **Begründungen:** Punkte stehen in der Hälfte ihres Teams (21 links, 9
  rechts, wie eine Anzeigetafel). Übereinander auf dem Netz brauchten sie
  A/B-Marker und wurden trotzdem als Reihe gelesen. Beide Punktezellen
  haben dieselbe feste Breite.
- **Barrierefreiheit:** ein Element je Team
  („Team A: 3 Anna, 7 Ben. 21 Punkte“); Netz-Zustand als eigenes Element.
- **SwiftUI:** `Grid(horizontalSpacing: 0, verticalSpacing: 0)`:

```swift
Grid(horizontalSpacing: 0, verticalSpacing: 0) {
  if heads { GridRow { HeadLabel("Team A"); Color.clear.gridCellUnsizedAxes([.horizontal, .vertical])
                       Color.clear; Color.clear; HeadLabel("Team B") } }
  ForEach(0..<rows, id: \.self) { r in
    GridRow {
      Seat(t1[r]).overlay(alignment: .top) { if r > 0 { Divider().overlay(.ritmo.glassSep) } }
      if r == 0 { innerA.gridCellAnchor(.center) }    // vertikal über beide Reihen: s. u.
      ...
    }
  }
}
```

`Grid` kann keine Zellen über Reihen spannen. Deshalb **nicht** mit
`Grid`, sondern mit einem `HStack` aus fünf Spalten bauen, jede Spalte ein
`VStack`:
`HStack(spacing: 0) { VStack { SeatA0; Divider; SeatA1 }.frame(maxWidth: .infinity); innerA; NetColumn(items).frame(width: netW); innerB; VStack { SeatB0; Divider; SeatB1 }.frame(maxWidth: .infinity) }`,
die beiden Spielerspalten mit `.frame(maxWidth: .infinity)` gleich breit,
Punktezellen `.frame(width: 60)`. Rahmen
`.overlay(RoundedRectangle(cornerRadius: 18).strokeBorder(.ritmo.glassLine))`.

### 6.2 `TournamentCourtCard` (Court-Karte beim Host)

- **Zweck:** ein Court der laufenden Runde: Paarung, Ergebnis eintragen,
  bestätigen.
- **Aufbau** (`App.jsx:13324–13576`):
  - Karte `GLASS`, Rand 1 pt `glassLine` (bestätigt `o`), Radius 24,
    Padding 14 16 16. Einblenden `court-card` 500 ms, 60 ms je Court
    versetzt.
  - **Kopf** (Abstand 10): links Court-Name in Times fett 24 (max. Breite
    190, „…“), daneben ggf. `1V1`-Pille (Padding 4 × 8, `glassHi`, Rand
    `glassLine`, `t2` 10 / 700, `letterSpacing 1.2`) und bei King-Stufe 0
    die Plakette „KING“ (Centauri 9.5, `o` auf `oSoft`, Rand `o`). Rechts
    die Plakette `✓ FERTIG` (grün: Grund `g` 13 %, Rand `g`, 10 / 700,
    `letterSpacing 1.2`) und der Stift (30 × 30, Radius 9).
  - **Raster**: `MatchSlotGrid` mit `avatar 38`, `slotPad 8×6`,
    `heads=false`, `netW 48`. Punkte innen: Zelle 60 breit, 42 / 300,
    `letterSpacing -1`. Offen: Strich „–“ in `t3`; Führende Seite in `o`;
    bestätigt Sieger `o`, Verlierer `t2`, `court-score-pop`.
  - **Netz-Kreis** 40 auf der Kreuzung, Rand 1,5. Ein Zustand, **kein
    Knopf** (`role="img"`):

| Zustand | Grund | Rand | Inhalt |
|---|---|---|---|
| `vs`: nichts eingetragen | `glassHi` | `glassLine` | LineIcon `match` 22, weiß |
| `ready`: Regler stehen | `glassHi` | `o` | LineIcon `match` 22, orange |
| `done`: bestätigt | `o` | `o` | „✓“ schwarz 18 / 700, Animation `netPop` |

  - **Regler** (5.4), darunter der breite Knopf (Abstand 12):
    `14 : 7 bestätigen ›` (orange) · „Regler ziehen, um einzutragen“
    (grau) · `✓ 14 : 7 bestätigt · ändern` (Kontur, öffnet wieder).
  - Optional Tier-Chip (RITMO-DNA-Chemie) darunter: Padding 7 × 12,
    Radius 13, Farbe des Tiers.
- **Begründungen:** Der Haken kommt erst mit dem Bestätigen (vorher sah
  „beide Stände stehen“ aus wie „erledigt“). Bestätigt klappt nichts ein,
  sonst springt die Liste um eine halbe Karte. Kein „• LIVE“ und kein
  Court-Emoji mehr. Der Name ist Titel, keine orange Plakette (Orange ist
  Status).
- **Barrierefreiheit:** Netz-Kreis
  `.accessibilityLabel("Noch kein Ergebnis" | "Ergebnis eingetragen — unten bestätigen" | "Ergebnis bestätigt")`.
  Knopf mit vollem Text. Karte als Container mit dem Court-Namen als Header.
- **SwiftUI:**

```swift
struct CourtCard: View {
  let court: CourtMatch; let name: String; let teams: [TeamInfo]?
  @Binding var s1: Int?; @Binding var s2: Int?; let done: Bool
  var onConfirm: () -> Void; var onReopen: () -> Void; var onEditLineup: () -> Void
  var netState: NetState { done ? .done : (s1 != nil || s2 != nil) ? .ready : .vs }
  var body: some View {
    VStack(spacing: 0) {
      CourtCardHeader(name: name, single: court.single, king: court.lvl == 0, done: done, onEdit: onEditLineup)
        .padding(.bottom, 10)
      MatchSlotGrid(court: court, avatar: 38, slotPad: .init(8, 6), heads: false, netWidth: 48, teams: teams,
                    innerA: ScoreCell(value: s1, other: s2, done: done),
                    innerB: ScoreCell(value: s2, other: s1, done: done),
                    net: [NetBadge(state: netState).id(netState)])
      PointsInput(s1: $s1, s2: $s2, disabled: done).padding(.top, 10)
      ConfirmButton(s1: s1 ?? 0, s2: s2 ?? 0, ready: netState != .vs, done: done,
                    confirm: onConfirm, reopen: onReopen).padding(.top, 12)
    }
    .padding(EdgeInsets(top: 14, leading: 16, bottom: 16, trailing: 16))
    .modifier(GlassCard(radius: 24))
    .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous)
      .strokeBorder(done ? Color.ritmo.o : .ritmo.glassLine))
    .sensoryFeedback(.success, trigger: done)
  }
}
```

`NetBadge` animiert beim Wechsel auf `.done` mit
`.transition(.scale(0.35).combined(with: .opacity))` und einer Keyframe-
Animation (`keyframeAnimator`: scale .35 → 1.18 → 1, rotation −120° → 8°
→ 0°, 420 ms).

**Court-Reihe im laufenden Turnier** (`App.jsx:15359`): Karten
nebeneinander, Wischen mit Scroll-Snap, jede `100 % − 22` breit, Rand
14 (`margin 0 -22`, `padding 0 14`), die nächste schaut herein. Darunter
Punkte je Court (aktiv orange 18 × 6, bestätigt hell 6 × 6, offen gedimmt;
antippbar). Beim Rundenwechsel springt die Reihe auf Court 1.
SwiftUI: `ScrollView(.horizontal) { LazyHStack(spacing: 8) { ForEach { CourtCard.containerRelativeFrame(.horizontal) { w, _ in w - 22 } } }.scrollTargetLayout() }.scrollTargetBehavior(.viewAligned).contentMargins(.horizontal, 14).scrollPosition(id: $carIdx)`
plus Punktreihe.

### 6.3 Timer-Karte im laufenden Turnier (Kopfzeile)

- **Zweck:** Rundenzeit **und** Aufklapper für die nächste Auslosung.
- **Aufbau** (`App.jsx:15140–15240`), Reihe aus Timer-Karte (`flex 1`),
  Ansicht-Knopf (58 breit, Glas, Radius 20; aktiv weiß mit schwarzem
  `ViewSwitchIcon` 27) und Historie-Knopf (58, LineIcon `historie`):
  - **Ruhe:** Glas, Radius 20, Padding 10 12 10 10, Lücke 10. Links
    Play-Kreis 40 (`o`, Glyph schwarz 15), rechts Zeit 30 / 700 `t1`
    tabular, Chevron 15 (gedreht 90°).
  - **Läuft** (ab erstem Start): Grund **schwarz**, Radius 999, kein Rand,
    kein Schatten. Kreis getönt (`o` 34 %) mit orangem Pause/Play 16.
    Daneben wächst „Zurücksetzen“ (34, Weiß 16 %, `arrow.clockwise` 15)
    heraus. Zeit 32 / **300** orange, pausiert Deckkraft .6.
    Übergänge .5 s `ease-out-quint`.
  - **Zeit um:** Kreis Weiß 20 % mit `arrow.clockwise`, „Zeit um“ 13 / 500
    vor der Zahl, Farbe `r`; Zurücksetzen fehlt (der Hauptknopf trägt den
    Neustart).
  - **Aufgeklappt** („Danach“): wieder Glas, die Uhr tritt ganz beiseite.
    Kreis zeigt die Stoppuhr (schwarz auf `o`) und führt zurück. Text
    „DANACH“ (Centauri 10, `t3`) + „Runde n“ (`o` 19 / 700). Darunter fährt
    ein Fach aus (schiebt den Inhalt, legt sich nicht darüber): je Court
    eine Zeile (Name, beide Paare, `VS`) und eine Pausen-Zeile. Höhe
    **gemessen**; ab 320 scrollt es in sich. Ohne Vorschau (Mexicano,
    Team-Mexicano, K.-o., King of the Court) steht dort ehrlich „steht noch
    nicht fest“.
- **Regeln:** Gezeigt wird genau `tourney.nextPreview`, nie neu gewürfelt.
  Der Rundenwechsel schließt das Fach.
- **Barrierefreiheit:** Kreis-Label „Rundenzeit starten/pausieren/neu
  starten/anzeigen“; Aufklapper `aria-expanded`, Label „Nächste Runde
  anzeigen“. Zeit als `.accessibilityValue("4 Minuten 12 Sekunden")`,
  `.updatesFrequently`.
- **SwiftUI:** eine View mit `enum TimerCardMode { idle, running, paused, finished, next }`;
  Form per
  `.background(mode.isCapsule ? AnyShapeStyle(.black) : AnyShapeStyle(.white.opacity(0.06)), in: .rect(cornerRadius: mode.isCapsule ? 40 : 20, style: .continuous))`
  mit `.animation(.timingCurve(0.22,1,0.36,1,duration:0.5), value: mode)`.
  Die Zeit kommt aus `TimelineView(.periodic(from: .now, by: 1))` und einem
  im Store gehaltenen Endzeitpunkt (nicht herunterzählen; ein Endzeitpunkt
  überlebt den Hintergrund). Fach:
  `if nextOpen { NextRoundList().transition(.move(edge: .top).combined(with: .opacity)) }`.

### 6.4 `TimerCapsule` (Timer im Single Match)

- **Zweck:** Rundentimer im Single Match. Ein Rahmen für alle Zustände:
  der Start ist ein Morph, kein Wechsel.
- **Aufbau** (`App.jsx:7384–7502`):
  - **Ruhe:** Glas, Radius 22, Höhe gemessen (Titel „Timer“ Times 21 +
    `MinuteRuler` + Zeile). Unten links Play-Kreis 52 (`o`, Schatten
    `0 4 16 oGlow`, Glyph schwarz 20), rechts „12:00“ in 41 / 400.
  - **Läuft:** Höhe 80 (`CAP_H`), Radius 40, Grund schwarz, kein Rand;
    Titel und Skala blenden nach oben weg (−14 pt, .22 s). Knopf getönt
    `o` 34 % mit orangem Pause 22; daneben wächst „abbrechen“ (52, Weiß
    20 %, weißes × Strich 2,6) heraus (Breite 0 → 52, `scale .4 → 1`).
    „Timer“ 16 / 500 vor der Zahl; Zahl 46 / **300** orange; pausiert
    Deckkraft .6.
  - **Zeit um:** Knopf Weiß 20 % mit `arrow.clockwise`, Text „Zeit um“,
    Farbe `r`.
  - Alle Bewegungen .52 s `ease-out-quint`, Farben .4 s.
- **SwiftUI:** wie 6.3. Höhenwechsel per `.frame(height: running ? 80 : nil)`
  in einem `VStack`, dessen oberer Teil per `.transition(.offset(y: -14).combined(with: .opacity))`
  verschwindet. Signalton und Ansagen beim Ablauf siehe 04.

### 6.5 `MatchPager`, `PadelCourtBlue`, `MatchRoles` (Teilnehmeransicht)

- **Zweck:** zwei Seiten zum Wischen beim Live-Teilnehmer: **Jetzt** (das
  laufende Match als `MatchSlotGrid`) und **Danach** (nächstes Match auf
  einem blauen Court).
- **Aufbau:**
  - Pager mit Scroll-Snap, Seitenpunkte 20 × 7 (aktiv) / 7 × 7.
  - `PadelCourtBlue` (`App.jsx:12289`): Court quer in den Proportionen
    20 m × 10 m, blauer Verlauf, weiße Linien, Kugeln auf den Positionen.
  - `MatchRoles` (`:12460`): unter dem Court „MIT“ / „GEGEN“ (Centauri 9,
    `letterSpacing 1.6`, Spalte 74 breit) + Namen 13.5 / 700 mit „ & “.
    Steht der Nutzer nicht selbst drauf: „TEAM A“ / „TEAM B“.
  - Der Pager steht außerhalb der Eingabekarte, damit Pausierende auch
    sehen, was kommt.
- **Quelle:** `App.jsx:12502`.
- **SwiftUI:** `TabView(selection:) { … }.tabViewStyle(.page(indexDisplayMode: .never))`
  plus eigene Punkte, oder horizontale `ScrollView` mit `.paging`.
  `PadelCourtBlue` als `Canvas`: `viewBox 320 × 170`, Court-Rechteck
  300 × 150 (Radius 4), Füllung senkrechter Verlauf `blue` 46 % → 14 %,
  Rand `blue` 1,6; Linien weiß Deckkraft .5; Spieler-Kugeln schwarz 55 %
  mit weißer Nummer, eigene Kugel `o` mit schwarzer Nummer.
  `role="img"`, Label „Court mit der Aufstellung des nächsten Matches“.

### 6.6 `ServeOrb` (Aufschlag im Match-Vollbild)

- **Aufbau:** oranger Ring mit Pfeil neben den Games des aufschlagenden
  Teams. Der Pfeil zeigt aus Sicht des Aufschlägers: von rechts ↖, von
  links ↗. Teamwechsel: der Ring gleitet in die andere Hälfte (0,7 s
  `ease-ios`); Seitenwechsel: nur der Pfeil dreht. Position an der
  Games-Zeile gemessen.
- **Quelle:** `App.jsx:151` (Match-Bereich).
- **SwiftUI:** `matchedGeometryEffect` oder `.position` aus einem
  `anchorPreference` der Games-Zeile; Pfeil per `.rotationEffect`.

---

## 7. Tabellen und Turnierlisten

### 7.1 `LbRow` (Tabellenzeile)

- **Zweck:** eine Zeile, vier Aufrufer: Tabelle im laufenden Turnier,
  Endstand, Teilnehmeransicht, Beenden-Sheet. Ruhig, große Zahlen, keine
  Spalten: `Platz | Name + „4 S · 0 N · 1 P“ | Wertung`.
- **Aufbau** (`App.jsx:8368`): Padding 12 16 12 14, Lücke 12, Trenner
  `glassSep`.
  - Platz: Space Grotesk 300, 24, `lineHeight 1`; 1–3 in `LB_MEDAL`
    (`#FFC83D`, `#C9CDD2`, `#D9883F`), sonst `t3`.
  - Name 16 / 600 einzeilig, ggf. `suffix`.
  - Unterzeile 12.5 `t3` „4 S · 0 N · 1 P“.
  - Rechts `children` (meist `LbScore`).
  - `highlight` (eigene Zeile): Grund `oSoft`.
- **Begründung:** Keine Kugel mit Spielernummer zwischen Platz und Name
  (las sich als zweiter Platz). Keine SP/S/N/P-Spalten (senkrecht
  verglichen hat niemand).
- **Barrierefreiheit:** ein Element: „Platz 1, Anna, 4 Siege, 0
  Niederlagen, 1 Pause, 62 Punkte“.
- **SwiftUI:** `HStack(spacing: 12) { Text("\(rank)").font(RitmoFont.sans(24, .light)).monospacedDigit().foregroundStyle(rank <= 3 ? .ritmo.medal[rank-1] : .ritmo.t3).frame(minWidth: 26); VStack(alignment: .leading, spacing: 2) { name; sub }; Spacer(); score }.padding(.init(top: 12, leading: 14, bottom: 12, trailing: 16))`.

### 7.2 `LbScore`, `lbShow`, `PauseBonusChip`

- **LbScore** (`App.jsx:8397`): Zahl Space Grotesk 300 / 28 (`small`:
  17 / 500), Führender `o`, sonst `t1`. Darunter Einheit 10 / 600 `t3`
  („Punkte“, „Siege“) bzw. „angepasst“ nach Korrektur, ggf.
  `PauseBonusChip`. Im laufenden Turnier ist die Wertung ein **Knopf**
  (öffnet `PointsEditModal`) mit kleinem Stift vor der Einheit; er greift
  per negativem Rand bis an die Zeilenkante (der Stift allein war ein
  12-pt-Ziel).
- **lbShow** (`:8410`): bei King of the Court (`winMode 'position'`) statt
  einer Zahl der Court des letzten Matches + Sieg/Niederlage.
- **PauseBonusChip** (`:13580`): Pille Radius 8, Padding 1 × 6, Grund
  `blueSoft`, Rand 1 pt `blue`, Text `blue` 9.5 / 700, Pause-Glyph + „+3“.
- **SwiftUI:** `VStack(alignment: .trailing) { Text(value).font(RitmoFont.sans(28, .light)).monospacedDigit(); HStack { if editable { LineIcon(.bearbeiten, size: 10) }; Text(unit).sg(10, .semibold) } }`
  als `Button` mit `.contentShape(Rectangle().inset(by: -12))`.

### 7.3 Endstand-Bausteine (`TournamentLeaderboard`)

- **Titelseite:** `SIEGER` Centauri 12 `o` `letterSpacing 2.8`; darunter der
  Name mit orangem Punkt in `HEAD_SERIF`, Größe nach Länge (88 bis 6
  Zeichen, dann 68 / 52 / 42), `lineHeight .95`; bei Teams die Spieler
  14.5 / 600 `t2`. Darunter `winLine` kursiv 15 `t2` (aus der Turnier-id
  gewählt, in App und PDF gleich). Optional Titelbild hinter dem Namen, per
  Maske nach unten ausgeblendet.
- **Drei Glaskacheln** (Punkte, Siege, Matches): Zahl 34 / 300, Label
  11.5 / 600 `t2`; die gewählte Wertung orange.
- **„Ganze Tabelle“** klappt auf (Times 19 / 700 + Kugeln 2–4 als
  Vorschau); daneben „Rundenverlauf“ (Sheet). Danach „Teilen“ (PDF) und
  „Neues Turnier“.
- Foto `dim .3`.
- **Quelle:** `App.jsx:15707`.
- **SwiftUI:** `ScrollView` mit `VStack`. Name mit
  `.minimumScaleFactor(0.5).lineLimit(2)` **zusätzlich** zur Stufenregel.
  Aufklappen per `DisclosureGroup` mit eigenem Label-Stil oder `if open`
  mit Transition.

### 7.4 `ConfettiBurst` siehe 11.2.

### 7.5 `EndReviewSheet` (Turnier beenden, zwei Schritte)

- **Zweck:** Prüfung vor dem Beenden.
- **Schritt 1:** Tabelle (gleiche Rechnung wie der Endstand), Hinweis auf
  offene Matches. Unten drei **Rollen-Kreise** nebeneinander, 58 pt, Label
  darunter weiß 12.5 / 700: `‹ Zurück` (gelb, Glyph schwarz), `Review`
  (blau, weiß, öffnet den Rundenverlauf), `Weiter ›` (orange, schwarz).
- **Schritt 2:** Bestätigung. Dieselbe Reihe im selben Drei-Spalten-Raster
  mit leerer dritter Spalte: `‹ Zurück` (gelb) und `■ Turnier beenden`
  (rot, weiß). „Zurück“ bleibt so auf demselben Pixel (x = 18 bei 390), und
  über 60 pt Abstand schützen vor dem endgültigen Knopf.
- **Gleiche Höhe:** Beide Schritte liegen in derselben Rasterzelle, der
  inaktive unsichtbar. Das Sheet ist dadurch so hoch wie der höhere
  Schritt (gemessen 580–660) und springt beim „Weiter“ nicht. Knopfreihe
  `marginTop: auto`.
- **Quelle:** `App.jsx:14056`, Kreise `:14102`.
- **SwiftUI:**
  `ZStack { Step1().opacity(step == 0 ? 1 : 0).accessibilityHidden(step != 0); Step2().opacity(step == 1 ? 1 : 0).accessibilityHidden(step != 1) }`.
  `ZStack` nimmt die Größe des größeren Kinds an, genau wie die
  Rasterzelle. Rollen-Kreis:
  `VStack(spacing: 8) { Circle().fill(color).frame(width: 58, height: 58).overlay(icon.foregroundStyle(ink)); Text(label).sg(12.5, .bold) }`
  als ein Button. Destruktiv mit `.sensoryFeedback(.warning, …)`.

### 7.6 `LiveTourneyCard` (Live-Liste)

- **Laufend** (große Karte, `App.jsx:16001`): `GLASS`, Radius 26, Padding
  18 18 16 (mit Cover 0).
  - Format als Ressort (Centauri 10.5, `letterSpacing 2.2`, `o`,
    Versalien).
  - Name in **Caslon** 28, `lineHeight 1.12`, max. 2 Zeilen, Abstand 10 / 8.
  - Zeile „Runde n“ (13 `t2`, tabular) + ein Segment **je Court** der
    laufenden Runde (Höhe 4, Radius 2, Lücke 4; bestätigt `o`, sonst
    `rgba(255,255,255,.16)`) + „2/3“.
  - Fußzeile (Abstand 14, Haarlinie oben `glassSep`, Padding oben 13):
    `OrbStack` 28, „3 Courts“ 13 `t2`, rechts „Weiter ›“ (orange Pille,
    Padding 9 × 16, 13 / 700 schwarz).
  - **Mit Titelbild:** der Kopf wird ein Bild 150 hoch (Ausschnitt
    50 % / 40 %), Verlauf `rgba(0,0,0,.3) → transparent 40 % → .75`, Format
    oben, Name unten weiß.
  - **Kein Timer** auf der Karte (die Zeit tickt nur im Turnier, hier stünde
    eine eingefrorene Zahl). **Kein „läuft“-Punkt.**
- **Beendet / Entwurf** (schlanke Zeile): `GLASS`, Radius 20, Padding
  13 × 16, Lücke 14. Links Pokal 22 bzw. Stift 21 (Entwurf Deckkraft .7)
  oder Cover 46 × 46 Radius 12. Name Caslon 19 (Entwurf `t2`), Unterzeile
  12.5 `t2` („Sieger Anna · 12. Okt.“ bzw. „Entwurf · Americano · 8
  Spieler“), Chevron 16 `t3`.
- **Gedrückt:** Grund `glassHi`. Keine Kursive auf Turnier-Karten.
- **Barrierefreiheit:** ganze Karte ein Button; Label „Americano, Dienstag
  Runde, Runde 3, 2 von 3 Courts fertig, weiter“.
- **SwiftUI:** `Button { open } label: { LiveCardContent }.buttonStyle(.ritmoGlassCard(radius: 26))`;
  Name `.font(RitmoFont.card(28)).lineLimit(2)`.

**Leere Live-Liste:** Standfirst „Hier erscheinen deine laufenden Matches
und Turniere.“ und zwei gestrichelte Platzhalter-Karten („Neues Turnier“
startet direkt den Assistenten, „Einzelnes Match“). Gestrichelt:
`RoundedRectangle(cornerRadius: 20).strokeBorder(style: StrokeStyle(lineWidth: 1, dash: [5, 5]))`
in `glassLine`. **Papierkorb-Zeile** am Listenende, nur wenn etwas drin
ist (gleiche gestrichelte Sprache).

---

## 8. Listen-Gesten

### 8.1 `SwipeableCard` (Live-Liste: mehr · Teilen · Löschen)

- **Aufbau** (`App.jsx:7589`): hinter der Karte drei Pillen 54 × 40, Label
  11 / 700: „…“ grau `#8E8E93`, Teilen `o`, Löschen `r`. Sie liegen
  **unter** der Karte (Karte `zIndex 5`) und nehmen erst ab 8 pt
  Freilegung Berührungen an. Vorher lag „Löschen“ unsichtbar über den
  rechten 74 pt der Karte, und ein Tipp auf den Pfeil löschte.
- **Geste:**
  - Achse zuerst: ab 8 pt und eindeutig waagerecht (`|dx| > 1,4·|dy|`).
  - Folgt dem Finger 1:1 bis `DEL` = Leiste + 60, danach Gummiband
    `70·(1 − e^(−x/180))`.
  - Über der Schwelle übernimmt „Löschen“ den ganzen Streifen, die anderen
    blenden aus, Haptik (`buzz 12`, beim Zurücknehmen `buzz 4`).
  - Loslassen: über der Schwelle löschen; über `W·.45` offen einrasten;
    sonst zurück (380 ms `ease-ios`). Offene Karte fährt nach 3 s zu.
  - Löschen in zwei Schritten: Karte gleitet hinaus, nach 260 ms schließt
    sich ihr Platz (Höhe → 0 und `marginBottom: −gap`, .3 s `ease-ios`),
    erst danach `onDelete`.
- **SwiftUI:** In einer `List` die System-`.swipeActions(edge: .trailing, allowsFullSwipe: true)`
  mit drei Buttons (`role: .destructive` für Löschen, `.tint(.ritmo.o)` für
  Teilen, `.tint(.gray)` für mehr). Das System liefert Achsenentscheidung,
  Vollwisch, Haptik und das Schließen der Lücke. Weil die Live-Liste
  Glaskarten mit Abstand statt Listenzeilen zeigt:
  `List { ForEach { LiveTourneyCard().listRowBackground(Color.clear).listRowSeparator(.hidden).listRowInsets(.init(top: 6, leading: 22, bottom: 6, trailing: 22)) } }.listStyle(.plain).scrollContentBackground(.hidden)`.
  Kein eigener Gestencode. Die Rückfrage entfällt: Löschen geht in den
  Papierkorb, mit Undo-Toast.

### 8.2 `SwipeableRow` (Spielerliste im Setup)

- **Aufbau** (`App.jsx:7504`): eine Aktion „Löschen“ (rot, weiß 12 / 700,
  Papierkorb-Glyph 15) füllt genau den freigewischten Streifen (Breite
  `−tx`, Radius `min(12, −tx/2)`). Freilegen 86; Achse ab 8 pt mit 1,6:1;
  voll durchgezogen ab `W + 70` löscht; Snap ab `W·.45`; fährt nach 3 s zu;
  Tipp auf die offene Zeile schließt nur.
- **SwiftUI:** `.swipeActions` mit einem destruktiven Button, oder in einem
  `ForEach` außerhalb einer `List`: `.onDelete` über
  `EditButton` entfällt; als Fallback ein Kontextmenü „Entfernen“.

### 8.3 Tastatur rollt das Feld mit

- Web: eigener Effekt gegen `visualViewport`, rollt den nächsten scrollenden
  Vorfahren in derselben Zeit wie die Tastatur, nur wenn nötig (Band 26 pt).
- **SwiftUI:** macht das System bei `ScrollView` + `TextField` von selbst.
  Zusätzlich `.scrollDismissesKeyboard(.interactively)` und für das
  fokussierte Feld `ScrollViewReader.scrollTo(id, anchor: .center)` nur dann,
  wenn es verdeckt ist. Kein globales „smooth scroll“.

---

## 9. Profil, Home, Hub

### 9.1 `SlotNumber` / `SlotReel` (Profil-Level als Slot-Machine)

- **Zweck:** das RITMO-Level (104 pt, Space Grotesk 300) dreht **gewollt**
  wie eine Slot-Machine.
- **Aufbau:** je Ziffer eine Walze (0–9 viermal untereinander = 40 Felder,
  1 em sichtbar, `overflow hidden`).
  - Erstes Einblenden: jede Walze startet auf 0 und dreht eine feste Zahl
    Runden (Walze i: `min(i,2)+1`). Ziel = `(min(i,2)+1)·10 + Ziffer`,
    Dauer `1,4 + i·0,55` s (1,4 / 1,95 / 2,5), Kurve `(.3,.05,.12,1)`, ohne
    Nachfedern.
  - Bei Änderung dreht nur die betroffene Walze, vorwärts und unter einer
    Runde, 1,3 s.
  - Nach dem Anhalten springt sie unsichtbar in den mittleren Durchlauf.
  - Reduzierte Bewegung: steht sofort.
- **Begründung:** Das Ziel wird synchron über eine Referenz gerechnet,
  nicht in einem State-Updater (sonst drehte eine Änderung eine Runde zu
  viel).
- **Quelle:** `App.jsx:3240–3290`.
- **SwiftUI:**
  `HStack(spacing: 0) { ForEach(digits.indices) { i in SlotReel(digit: digits[i], index: i) } }`;
  `SlotReel` = `VStack { ForEach(0..<40) { Text("\($0 % 10)") } }.offset(y: -CGFloat(pos) * lineHeight).frame(height: lineHeight, alignment: .top).clipped()`
  mit `.animation(.timingCurve(0.3,0.05,0.12,1,duration: 1.4 + 0.55 * Double(i)), value: pos)`.
  Für den Rücksprung `withTransaction(Transaction(animation: nil))`.
  Alternative auf iOS 17: `Text(level).contentTransition(.numericText())`
  ist **nicht** gleichwertig (keine Runden); nur als Fallback bei
  reduzierter Bewegung. Barrierefreiheit: ein Element „Level 4,2“.

### 9.2 `ProfileTrio`

- **Aufbau:** drei Kennzahlen (Matches, Siege, Turniere) linksbündig mit
  senkrechten Haarlinien `glassSep`; Zahl 30 / 300 tabular, Label 12.5
  `t2`.
- **Quelle:** `App.jsx:3313`.
- **SwiftUI:** `HStack(spacing: 0) { ForEach { VStack(alignment: .leading) {…}.frame(maxWidth: .infinity, alignment: .leading); Divider() } }`.

### 9.3 `ProfileBackdrop`, `ProfileSub`, `WallpaperSheet`

- **ProfileBackdrop** (`App.jsx:3292`): Foto (`foto`) oder Verlauf + Korn
  aus `wallpapers.js` (05, 5.2); trägt `data-photo-backdrop`.
- **ProfileSub** (`:3582`): Rahmen der drei Unterseiten: Schriftzug,
  Ressort, Schlagzeile `HEAD_SERIF` 52 (bis 64), Haarlinie; unten Home
  links, Person rechts (zurück).
- **WallpaperSheet** (`:3400`): Raster der acht Hintergründe als Kacheln mit
  Name und Unterzeile; Tipp übernimmt sofort, „Fertig“ schließt. Erreicht
  über ein Menü beim Tipp aufs Profilbild (Foto wählen, Hintergrund ändern,
  Foto entfernen).
- **SwiftUI:** `ProfileBackdrop(id:)` als `ZStack { gradient; Image("grain").resizable(resizingMode: .tile).blendMode(.overlay).opacity(grain) }`;
  Menü als `Menu` oder `.confirmationDialog`; Sheet mit
  `LazyVGrid(columns: [.init(.adaptive(minimum: 100))])`.

### 9.4 `MatchCard` (Match-Verlauf)

- **Aufbau** (`App.jsx:3822`): `GLASS`, Radius 20, Padding 16 18 12. Kopf
  mit Ereignis (Turniername bzw. „Single Match“), Datum, Ergebnispunkt 6
  (Sieg `g`, Niederlage `r`). Zwei Zeilen je Team (Anzeigetafel): Namen,
  eigenes Team mit „DU“ (10.5 `o`), rechts Satzzellen 34 breit, 22 / 300,
  rechtsbündig. **Satz-Matches zeigen immer drei Satzspalten**; ein nicht
  gespielter dritter Satz steht als gedimmter Strich. Ohne Namen (alte
  Einträge) „Dein Team“ / „Gegner“.
- **SwiftUI:** `Grid` mit `GridRow` je Team und festen Spaltenbreiten 34.

### 9.5 `HubBigCard` (Turnier-Bereich)

- **Aufbau** (`App.jsx:20658`): `GLASS`, Radius 20, Padding 20 × 18, Lücke
  16. Icon-Kreis 52 (`glassHi`, Rand `glassLine`), Titel Times fett 22,
  `lineHeight 1.1`, Beschreibung 13 kursiv `t2`, Chevron. Gedrückt
  `glassHi`, Einblenden `.fu` mit `delay`.
- **SwiftUI:** `NavigationLink` mit `.buttonStyle(.ritmoGlassCard(radius: 20))`.

### 9.6 Home-Bausteine

- **Spielen-Knöpfe:** zwei `GlassCircle` 56, Lücke 30, Label Times 22
  darunter (`App.jsx:4956`).
- **`HomeEventCard`** (`:4869`): Radius 20, Rand Weiß 22 %, Material
  `GlassSurface` (nur hier, `HOME_CARD_GLASS`: Blur 10, Helligkeit 58,
  Hintergrund 6 %), Padding 16 16 14. Links Tag Times fett 22 + Strich
  20 × 3, Monat und Uhrzeit **in Centauri** (bewusste Ausnahme, ab 15 pt),
  rechts Titel/Ort; Knöpfe „Kalender“ (`.ics`) und „Route“ (Maps). Prüfen:
  „AUGUST 2026“ passt bei 390.
- **`HomeDeco`** (`:4788`) mit **`useDecoSpring`** (`:4752`): Punktmuster in
  Weiß 30 % hinter jeder Überschrift. Beim Wischen stößt eine Feder an
  (`v += −.075·p − .16·v`, Ausschlag gekappt bei 1,4, Anstoß
  `0.012 × Geschwindigkeit`, max. .35). Jeder Punkt liest sie mit eigener
  Verzögerung aus einem Ringpuffer (64 Bilder), so läuft eine Welle durch
  das Muster: Punktkreuze springen wie ein Ball, das Teilen-Zeichen spreizt
  seine Knoten, das Dreieck steigt Spalte für Spalte. Reduzierte Bewegung:
  steht.
- **Abstände Home:** oben `safeTop + 108`, Rand 20, zwischen Abschnitten
  54 / 58.
- **SwiftUI:** Event-Karte mit `.ritmoGlass` oder `GlassCard`; Kalender
  über EventKit (`EKEventEditViewController`), Route über
  `MKMapItem.openInMaps`. `HomeDeco` als `Canvas` in `TimelineView(.animation)`,
  die Feder im `@Observable`-Modell, angestoßen per
  `onScrollGeometryChange` (iOS 18) bzw. `GeometryReader` + `PreferenceKey`
  auf iOS 17. Die Zeitleiste läuft nur, solange sich etwas bewegt
  (`TimelineView(.animation(paused: settled))`).

---

## 10. Bibel: Inhaltsverzeichnis, Blättern, Textbausteine

### 10.1 `WissenList` (Inhaltsverzeichnis)

- **Aufbau** (`App.jsx:21487`): je Gruppe eine `SectionRule` und eine
  Glaskarte (Radius 22); je Kapitel eine Zeile, Padding 16 × 18, Trenner
  `glassSep`. Nummer „01“ Times kursiv fett 30 `o`, Breite 38. Titel Times
  fett 20 (`lineHeight 1.2`), Vorspann 13 kursiv `t2`. Gelesen-Markierung
  rechts. Nummern laufen über Gruppen durch. Unten 140 Polster.
- **SwiftUI:** `ForEach(groups) { SectionRule(...); VStack(spacing: 0) { ForEach(chapters) { NavigationLink { … } label: { ChapterRow } } }.modifier(GlassCard(radius: 22)) }`.

### 10.2 `ChapterPager` und `RulesDetailLayout`

- **Zweck:** Blättern durch Kapitel als **eine Bahn**, nicht als
  Screenwechsel. Ein Rahmen bleibt stehen (Foto `dim .38`, Kopf,
  Knopfleiste), die Kapitel liegen nebeneinander.
- **Aufbau:**
  - Kopf: „Kapitel n von N“, Titel `HEAD_SERIF` 34, Vorspann, Icon im
    Glaskreis 54, Fortschritt aus Segmenten (Höhe 3, Lücke 4).
  - Seite: eigener Scroller.
  - Ende: „‹ Zurück“ / „Weiter ›“ mit Namen des Nachbarn
    (`prevLabel`/`nextLabel` bei Spielstilen).
- **Geste:**
  - Achse zuerst, Gummiband an den Enden (Faktor .28).
  - Blättern ab 22 % Breite oder Geschwindigkeit > .45 pt/ms.
  - Ausfahren 440 ms `ease-ios` (`PG_MS`), erst dann wechselt der Index.
  - Kopf rechnet mit `p = Kapitel − dx/Breite`: Segmente füllen sich
    stetig, Titel/Vorspann/Icon blenden über.
  - Gerendert werden das aktuelle Kapitel und die Nachbarn, geschlüsselt
    nach Kapitel-id (der Nachbar wird zum aktuellen, ohne neu gebaut zu
    werden).
- **Quelle:** `App.jsx:21123–21420`.
- **SwiftUI:**

```swift
ScrollView(.horizontal) {
  LazyHStack(spacing: 0) {
    ForEach(chapters) { ch in ChapterPage(ch).containerRelativeFrame(.horizontal).id(ch.id) }
  }.scrollTargetLayout()
}
.scrollTargetBehavior(.paging)
.scrollPosition(id: $current)
.onScrollGeometryChange(for: CGFloat.self) { $0.contentOffset.x / $0.containerSize.width } action: { _, p in progress = p }
```

Der Kopf liest `progress` (stetig) für Segmente und Überblendung. Die
Systemkurve von `.paging` ist der `ease-ios` nahe. Auf iOS 17 fehlt
`onScrollGeometryChange`; dort per `GeometryReader` in der Seite und
`PreferenceKey`.

### 10.3 Textbausteine `RulesH`, `RulesP`, `RulesUl`, `RulesDef`

| Baustein | Aufbau | Quelle |
|---|---|---|
| `RulesH` | oranger Strich 16 × 2 über/vor `HEAD_SERIF` 24; Abstand oben 28, unten 10 | `App.jsx:21067` |
| `RulesP` | Space Grotesk 15, `lineHeight 1.65`, `t1` Deckkraft .86 | `:21075` |
| `RulesUl` | wie `RulesP`, Punkte 6 statt Striche, `lineHeight 1.6` | `:21078` |
| `RulesDef` | Rand links 2 pt `glassLine`, Begriff Times fett 18 (`lineHeight 1.25`), Erklärung darunter wie `RulesP` | `:21092` |

Wer ein Kapitel schreibt, nimmt nur diese vier. SwiftUI: vier Views mit
`Text` + `.lineSpacing(size × (lh − 1.2))` (SwiftUI-Zeilenabstand ist
zusätzlich zur Standardhöhe ≈ 1.2). Inhalte aus JSON
([08](08-inhalte-und-bibel.md)).

### 10.4 `ShotArt` (Strichzeichnungen)

- **Aufbau** (`App.jsx:21421`): Schlagarten als CSS-Maske in `t1` (Höhe
  Vorgabe 170), beim ersten Sichtkontakt von links eingezeichnet
  (`clip-path`, `useInView` .3). Schläger (`dir="rackets"`) **nicht** als
  Maske, sondern als `<img>` in festen Pixeln (Breite = Höhe × Verhältnis),
  `invert(1)`; als Maske standen sie auf dem iPhone gestaucht. Rahmen
  Breite 100 %, Höhe 132.
- **SwiftUI:** SVG im Asset Catalog als Template;
  `Image("shot.smash").renderingMode(.template).resizable().scaledToFit().frame(height: 170).foregroundStyle(.ritmo.t1)`;
  Einzeichnen per `.mask(alignment: .leading) { Rectangle().frame(width: revealed ? nil : 0) }`
  mit `.onScrollVisibilityChange(threshold: 0.3)` (iOS 18) bzw.
  `onAppear`.

### 10.5 `WissenLanding`, `StylePoster`

- **WissenLanding** (`App.jsx:84`): Einstieg vor dem ersten Lesen: Kopf,
  Bild als gerahmte Karte (Radius 22), Schlagzeile, großer Weiter-Knopf.
  Foto `dim 0`.
- **StylePoster** (`:21964`): Spielstil-Poster (7:5) mit Radius `r`; ohne
  Bild (Hysterica) ein Karton in Posterfarbe mit dem Zeichen des Typs.
- **SwiftUI:** `Image(...).resizable().aspectRatio(7/5, contentMode: .fill).clipShape(.rect(cornerRadius: r))`,
  Fallback `RoundedRectangle().fill(posterColor).overlay(ArchetypeGlyph)`.

---

## 11. Effekte und Animationen

### 11.1 `LoadBar` / `NetStrip`

Vollständig in 05, Abschnitt 7.5.

### 11.2 `ConfettiBurst`

- **Aufbau** (`App.jsx:13924`): 140 Stücke, 4600 ms, Ursprung bei 38 %
  Höhe, aus der Mitte heraus. Schwerkraft .13 pt/Bild², Luftwiderstand
  .992 (x) / .994 (y), Drall; jedes Stück kippt um die eigene Achse
  (`scaleX = cos(Phase)`), genau das macht aus Rechtecken Konfetti. Start
  versetzt bis 520 ms. Farben `o`, `gold`, `t1`, `blue`. Läuft **einmal**;
  hängt über allem (Portal am Body, `zIndex 150`, nicht in der Karte mit
  `overflow hidden`). Reduzierte Bewegung: startet nicht.
- **SwiftUI:** `TimelineView(.animation)` + `Canvas` im Root-Overlay
  (`.allowsHitTesting(false)`, `.ignoresSafeArea()`), Partikel-Array mit
  eigener Physik je Bild; nach 4,6 s entfernen.

### 11.3 `TennisOrb` (Ball aus Punkten)

- **Aufbau** (`App.jsx:13822–13923`):
  - Kugel aus 1100 Punkten (`dots`) im Fibonacci-Gitter, je Bild gedreht
    (Neigung .42, Geschwindigkeit .9), perspektivisch projiziert (Abstand
    3,1, Radius .40 der Fläche).
  - Von hinten nach vorn gezeichnet: vorn groß und hell, hinten klein und
    matt.
  - Naht = echte Tennisball-Kurve `x = a·cos t + b·cos 3t`,
    `y = a·sin t − b·sin 3t`, `z = c·sin 2t` mit `a .7`, `b .3`,
    `c = 2√(ab) = .9165` (liegt genau dann auf der Einheitskugel). Die Naht
    ist eine eigene dichte Punktreihe in `o`; Feldpunkte näher als .085
    fallen weg.
  - **Canvas, nicht DOM**; Farben einmal aufgelöst (Canvas kennt keine
    CSS-Variablen).
  - Reduzierte Bewegung: ein Bild.
- **SwiftUI:** `TimelineView(.animation) { Canvas { ctx, size in … } }`.
  Punkte vorab berechnen, je Bild rotieren, nach z sortieren, `ctx.fill`
  kleine Kreise. Farben als `Color` (kein Auflösungsproblem).
  Bei 1100 Punkten in Canvas flüssig; sonst mit `.drawingGroup()`.

### 11.4 `TournamentStartSplash` (Vorhang „Aufschlag“)

- **Aufbau** (`App.jsx:13991–14055`): Foto `dim .5`, Schriftzug oben, in
  der Mitte `TennisOrb`, darunter nur „Aufschlag“ (Centauri 12, `o`,
  `letterSpacing 2.4`). Ball dreht 820 ms (`SPLASH_SPIN`), holt aus und
  fliegt 560 ms auf den Betrachter zu (`ballLaunch`, Skalierung + Glow),
  dann blendet der Vorhang aus. Der Screenwechsel passiert **sofort**
  darunter; der Vorhang deckt nur zu.
- **SwiftUI:** Overlay mit `phaseAnimator([.spin, .launch, .gone])` bzw.
  `keyframeAnimator` (scale 1 → .88 → 6, opacity 1 → 0); der Zielscreen ist
  schon gesetzt.

### 11.5 `WinModeDeco`

- **Aufbau** (`App.jsx:8808`): Zeichen hinter den Wertungs-Karten im
  Assistenten: Punkte als Punktmatrix „21“, Siege als Haken aus drei
  Knoten; Weiß 26 %, gewählt 42 %.
- **SwiftUI:** `Canvas` mit festen Punktkoordinaten.

### 11.6 Splash (Intro-Video)

- Video vollflächig (720p, 8,4 s, `AVPlayerLayer` `.resizeAspectFill`),
  leichter Verlauf, Schriftzug mittig, darunter `LoadBar(dur: 8400)` in
  Breite des Schriftzugs (`min(58vw, 250)`). Endet mit dem Video, Tippen
  startet sofort. Läuft das Video nach 1,5 s nicht, endet der Splash 0,9 s
  später; harte Grenze 10 s. „Skip Intro“ merkt sich die Wahl: dann Foto
  `dim .35` und 0,7 s Balken.
- **SwiftUI:** `VideoPlayer` ohne Steuerung bzw. eigene
  `UIViewRepresentable` mit `AVPlayerLayer`; `AVPlayerItem.status`
  beobachten; Statusleiste schwarz.

### 11.7 Fly-in / Fly-out (`useFlyIn`, `useFlyOut`)

- **Aufbau** (`App.jsx:8787–8807`): Neu Hinzugefügtes fliegt von links ein
  (−56 pt, 420 ms `ease-out-quint`). Entferntes fliegt nach rechts hinaus
  und klappt zu (84 pt, 400 ms `ease-ios`); gelöscht wird erst danach
  (`FLY_OUT_MS 400`). Was beim Betreten des Schritts schon stand, fliegt
  nicht.
- **SwiftUI:** asymmetrische Transition (05, 6.2) in `withAnimation`; das
  „schon da“ über ein `@State var appeared = false`, das nach dem ersten
  Erscheinen Transitions erst freischaltet.

---

## 12. Anmeldeseiten und Onboarding

### 12.1 Auth-Bausteine (`AUTH_*`, „wie bei ChatGPT“)

| Baustein | Aufbau | Quelle |
|---|---|---|
| `AUTH_SCREEN` | Grund `bg` flach (kein Foto), zentriert, Padding `safeTop + 40` / 22 / `safeBottom + 40`, Box `maxWidth 380` | `App.jsx:529–535` |
| `AuthMark` | Schriftzug klein, Breite 176, ohne Schatten | `:575` |
| `AUTH_H` | Titel Centauri 22, `lineHeight 1.25`, `letterSpacing 0.02em`, `wordSpacing 0.12em`, zentriert | `:540` |
| `AUTH_IN` | Feld als Pille, transparent, Rand 1 pt `glassLine`, Padding 16 × 22, 16 / 400; Fokus Rand `o`; Platzhalter statt Label | `:542` |
| `AUTH_BTN` | Hauptweg weiße Pille, Padding 16, schwarz 16 / 500 | `:545` |
| `AUTH_ALT` / `AuthSoon` | Google/Apple als Konturpille, Padding 15 × 22, Glyph links | `:547`, `:559` |
| `AuthOr` | „ODER“ zwischen zwei Haarlinien | `:550` |
| `AuthLink` | Link orange | `:567` |

Nirgends Kursive auf diesen Seiten. SwiftUI: `TextField`/`SecureField` mit
`.textFieldStyle(.ritmoPill)`
(`.padding(.vertical, 16).padding(.horizontal, 22).overlay(Capsule().strokeBorder(focused ? .ritmo.o : .ritmo.glassLine))`),
`.textContentType(.emailAddress / .password / .newPassword)`,
`.keyboardType(.emailAddress)`, `.submitLabel(.next)`. Apple-Anmeldung über
`SignInWithAppleButton(.signIn)` mit `.signInWithAppleButtonStyle(.white)`
(App-Store-Pflicht, sobald Google angeboten wird).

### 12.2 Onboarding und Assistent: Rahmen

- Foto `dim .45`; Ressort („Einrichten“ bzw. „Turnier“) Centauri 12;
  „Schritt n von N“ in **Space Grotesk** (Ziffern nie Centauri); Segmente
  je Schritt (Höhe 3, Lücke 5; erledigt `o`, offen `t4`); Schließen-Knopf
  40 rund (Glas).
- Schritt-Titel `HEAD_SERIF` 34 (`lineHeight 1.05`, Abstand 10),
  Standfirst kursiv 14 `t2` (Abstand 20), Kartentitel `HEAD_SERIF` 21.
- Felder `OB_INP`: Höhe 52, Radius 16, Grund `glassHi`, Rand `glassLine`,
  16 / 500, Padding 0 16.
- Fußzeile ohne eigenen Grund: `‹ Zurück` Text gelb links, `Weiter ›` bzw.
  `Turnier starten ›` orange Pille rechts (der Start war früher grün).
- Format-Kacheln im Schritt 1: Zweierraster, `minHeight 158`, Radius 22,
  Modus-Glyph im Kreis oben, Plakette rechts, Name unten (lange Namen
  kleiner statt Umbruch), Kurztext zweizeilig; die siebte über volle
  Breite.
- **Quelle:** Assistent `App.jsx:9159` (Kopf ~9285), Onboarding
  `:1387–1402`.
- **SwiftUI:** Assistent als `.fullScreenCover` über dem Konfigurator
  (Schließen heißt „frei weiterbauen“, nicht abbrechen; beide teilen den
  Entwurfs-Store). Schritte als `TabView(selection:)` mit
  `.tabViewStyle(.page(indexDisplayMode: .never))` und gesperrtem Wischen
  (`.gesture(DragGesture())`-Blocker) oder als `switch step` mit
  `.transition(.push(from: .trailing))`. Segmente:
  `HStack(spacing: 5) { ForEach(0..<n) { Capsule().fill($0 <= step ? .ritmo.o : .ritmo.t4).frame(height: 3) } }`
  mit `.accessibilityLabel("Schritt \(step+1) von \(n)")`.
  Format-Kacheln: `LazyVGrid(columns: [.init(.flexible(), spacing: 12), .init(.flexible())], spacing: 12)`.

---

## Anhang: Komponenten → Quelle (Schnellübersicht)

| Komponente | `src/App.jsx` | Abschnitt |
|---|---|---|
| `ObRadio`, `obOpt`, `OB_INP` | 1387–1402 | 2.3, 12.2 |
| `AUTH_*`, `AuthOr`, `AuthSoon`, `AuthLink`, `AuthMark` | 529–580 | 12.1 |
| `GlassOrb`, `pNum`, `TeamBadge`, `OrbStack` | 2334–2400 | 4.1–4.3 |
| `PHOTO_ROOT`, `GLASS`, `HEAD_SERIF`, `PhotoBackdrop` | 2473–2502 | 1.1, 2.1 |
| `ScreenHeader` | 2505 | 1.2 |
| `SectionRule` | 2563 | 1.3 |
| `KeepTab`, `BarBlur`, `navStore`, `navPillBus`, `TabBar` | 2612–2924 | 1.4–1.6 |
| `MatchBar` | 2925 | 1.7 |
| `SlotReel`, `SlotNumber` | 3240–3290 | 9.1 |
| `ProfileBackdrop`, `ProfileTrio`, `WallpaperSheet`, `ProfileSub` | 3292–3600 | 9.2–9.3 |
| `MatchCard` | 3822 | 9.4 |
| `useDecoSpring`, `HomeDeco` | 4752–4850 | 9.6 |
| `GlassCircle`, `HomeEventCard` | 4851–4920 | 1.8, 9.6 |
| `ResetModal` | 6797 | 3.3 |
| `MinuteRuler` (`RL_*`) | 6951–7100 | 5.2 |
| `TimerCapsule` | 7384 | 6.4 |
| `SwipeableRow`, `SwipeableCard` | 7504, 7589 | 8.1–8.2 |
| `useSheetDrag` | 7766 | 3.1 |
| `PlayerScanSheet` | 7888 | 3.5 |
| `CountControl`, `QuickStepper`, `QuickSheet` | 8154–8300 | 5.1, 3.2 |
| `LB_MEDAL`, `LbRow`, `LbScore`, `lbShow` | 8301–8420 | 7.1–7.2 |
| `CourtFlip`, `CourtGlyph`, `CourtTile`, `CourtMap` | 8449–8610 | 5.5, 5.8 |
| `TimeDial` | 8611 | 5.3 |
| `useFlyIn`, `useFlyOut`, `WinModeDeco` | 8787–8839 | 11.7, 11.5 |
| `CoverPicker`, `TeamPhotoPick`, `TeamRoster` | 8840–9054 | 5.6, 4.7, 4.6 |
| `GroupBtn`, `MixOptions`, `KingCourtPicker`, `KingCourtWertung` | 9061–9158 | 4.4, 4.5, 5.7 |
| `TournamentWizard` | 9159 | 12.2 |
| `RosterNamePicker`, `PadelCourtBlue`, `MatchSlotGrid`, `MatchRoles`, `MatchPager` | 12210–12560 | 6.1, 6.5 |
| `LineupEditSheet`, `PointsEditModal`, `PtsSlider`, `TournamentCourtCard` | 13140–13576 | 3.6, 3.3, 5.4, 6.2 |
| `PauseBonusChip`, `ViewSwitchIcon` | 13580, 13608 | 7.2, 6.3 |
| `TennisOrb`, `ConfettiBurst`, `TournamentStartSplash` | 13822–14055 | 11.2–11.4 |
| `EndReviewSheet` | 14056 | 7.5 |
| `TournamentPlay` (Timer-Karte 15140, Court-Reihe 15359, Platzkarte 15552, Pause-Dialog 15603) | 14623 | 6.2, 6.3, 5.8, 3.3 |
| `TournamentLeaderboard` | 15707 | 7.3 |
| `LiveTourneyCard` | 16001 | 7.6 |
| `SettingsCard`, `SettingsToggle`, `SettingsToggleRow`, `SettingsSection` | 16612, 17040–17080 | 2.4 |
| `HubBigCard` | 20658 | 9.5 |
| `RulesH`, `RulesP`, `RulesUl`, `RulesDef` | 21067–21100 | 10.3 |
| `PagerCtx`, `ChapterPager`, `RulesDetailLayout` | 21123–21420 | 10.2 |
| `ShotArt`, `WissenList`, `StylePoster` | 21421, 21487, 21964 | 10.4, 10.1, 10.5 |
| `WissenLanding`, `ServeOrb` | 84, 151 | 10.5, 6.6 |
| `LineIcon`, `PadelRacketIcon`, `TournamentModeIcon`, `LoadBar`, `NetStrip` | `src/icons.jsx` | 05, Abschnitt 7 |
| `LiquidGlass`, `makeGlassMap` | `src/liquidGlass.jsx` | 05, 4.2 |
