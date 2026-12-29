# 06b: Der Turnierbereich, Screen für Screen

Dieser Teil beschreibt jeden Screen, jedes Sheet und jeden Dialog des
Turnierbereichs so, dass er in SwiftUI nachgebaut werden kann, ohne dass der
Web-Code offen ist. Es ist der umfangreichste Bereich der App und der, für den
die Leute sie benutzen.

**Was hier nicht steht:**

- Paarungen, Wertung, Pausen-Ausgleich, King-of-the-Court-Leiter, K.-o.-Baum,
  Rundenempfehlung: siehe [03-spiellogik.md](03-spiellogik.md). Hier steht nur,
  *wann* die UI diese Funktionen aufruft und *was* sie anzeigt.
- Felder des Turnier-Objekts (`Tourney`, `Round`, `Court`, `Player`) und alle
  `ritmo_*`-Schlüssel: siehe [02-datenmodell.md](02-datenmodell.md). Hier wird
  nur genannt, welche Felder ein Screen liest (**R**) und schreibt (**W**).
- Tokens (Farben, Schriften, `GLASS`, `HEAD_SERIF`, Kurven): siehe
  [05-design-system.md](05-design-system.md).
- Wiederverwendbare Bausteine (`MatchBar`, `CountControl`, `MinuteRuler`,
  `TimeDial`, `CourtMap`, `MatchSlotGrid`, `LbRow`, `GlassOrb`, `LoadBar`):
  vollständig in [07-komponenten.md](07-komponenten.md). Hier steht nur ihre
  Verwendung und das, was für den Turnierbereich besonders ist.
- Supabase-Aufrufe (`createOnlineTournament`, `submitScore`, `subscribeToTournament`,
  `confirmReady` …): siehe [04-backend-und-dienste.md](04-backend-und-dienste.md).

**Quellenangaben** `src/App.jsx:zeile` beziehen sich auf den Stand, mit dem
diese Doku eingecheckt wurde. `App.jsx` hat 24.248 Zeilen.

**Kurzschreibweisen in diesem Dokument**

| Kürzel | Bedeutung |
|---|---|
| `T.o` | Orange, die Marke, „weiter“ |
| `T.r` | Rot, Abbruch und Endgültiges |
| `T.blue` | Blau, „nachsehen“, Pause |
| `T.yellow` | Gelb, „zurück“ |
| `T.g` | Grün, „fertig“, „bestätigt“ |
| `T.t1`…`T.t4` | Textfarben hell bis gedimmt |
| `GLASS` | klares Glas: 6 % Weiß, Haarlinie 22 %, weicher Schatten, kein Blur |
| `HEAD_SERIF` | Times, kursiv, fett (Überschriften) |
| Antiqua | Times (`T.fontSerif`), aufrecht fett für Kartentitel |
| Centauri | `T.fontDisplay`, Ressort-Zeilen, nie Zahlen |
| Grotesk | Space Grotesk (`T.fontSans`), alles andere, Zahlen mit `tabular-nums` |
| `buzz(n)` | Haptik-Impuls von n ms (iOS: `UIImpactFeedbackGenerator`, siehe Abbildung unten) |

**Haptik-Abbildung für iOS** (gilt für das ganze Dokument):

| Web | iOS |
|---|---|
| `buzz(3)`…`buzz(6)` | `.selection` bzw. `UISelectionFeedbackGenerator` |
| `buzz(8)`…`buzz(12)` | `UIImpactFeedbackGenerator(style: .light)` |
| `buzz(14)`…`buzz(18)` | `UIImpactFeedbackGenerator(style: .medium)` |
| `buzz(30+)` | `UINotificationFeedbackGenerator().notificationOccurred(.success)` |

---

## 0. Navigationskarte des Turnierbereichs

```
Home ──(Turnier-Knopf)──▶ tournament-hub
                           ├─ „Turnier starten“ ─▶ tournament-setup (+ Assistent als Vollbild darüber)
                           │                        ├─ Start lokal ─▶ [Start-Vorhang] ─▶ tournament-play
                           │                        ├─ Online ─▶ online-lobby ─▶ tournament-play (isHost)
                           │                        └─ Entwurf ─▶ Live-Tab (Liste)
                           ├─ Schnellstart-Karte ─▶ tournament-setup (mit Preset, ohne Assistent)
                           ├─ Stift auf Schnellstart ─▶ QuickStartSheet
                           └─ „Turnier beitreten“ ─▶ remote (JoinTournament)
                                                      ├─ RosterNamePicker / Freitext
                                                      ├─ Warten / Freigegeben
                                                      ├─ TournamentParticipantView
                                                      └─ „Als Bildschirm-Anzeige öffnen“ ─▶ ?display=PIN
tournament-play
  ├─ Werkzeug-Fach: Beenden ─▶ EndReviewSheet ─▶ tournament-leaderboard
  ├─ Werkzeug-Fach: Live teilen ─▶ LiveShareSheet (Handys | Bildschirm)
  ├─ Werkzeug-Fach: Platz-Ansagen ─▶ SoundCueSheet
  ├─ Werkzeug-Fach: Turnier bearbeiten ─▶ tournament-setup (isEdit) ─▶ zurück
  ├─ Historie-Knopf ─▶ RoundHistorySheet
  ├─ Stift auf Court-Karte ─▶ LineupEditSheet
  ├─ Wertung in Tabelle ─▶ PointsEditModal
  ├─ Platzkarte-Pille ─▶ Platzkarte-Overlay
  ├─ Pause-Knopf ─▶ Pause-Dialog
  └─ Nächste Runde ─▶ (RoundEndModal, wenn jemand pausiert) ─▶ nächste Runde
tournament-leaderboard
  ├─ Teilen ─▶ PDF (Share-Sheet)
  ├─ Neues Turnier ─▶ tournament-setup
  └─ Turnier bearbeiten ─▶ tournament-play (finished:false, letzte Runde)
?display=PIN ─▶ TournamentDisplay (ohne Konto, ohne Splash)
```

Routen sind Werte des `scr`-States in `App()` (`src/App.jsx:24084` ff.):
`tournament-hub`, `tournament-setup`, `online-lobby`, `tournament-play`,
`tournament-leaderboard`, `remote`. Die Anzeige `?display=` ist eine frühe
Rückgabe in `App()` (`src/App.jsx:23837`), vor jedem Login.

**SwiftUI-Vorschlag für die Navigation:**

```swift
enum TournamentRoute: Hashable {
    case hub, setup(SetupSeed), lobby(pin: String), play, leaderboard, join(pin: String?)
}
// Ein NavigationStack je Tab. Der Turnierbereich hängt im Live-Tab bzw. wird von Home gepusht.
// Der Assistent ist ein .fullScreenCover über dem Setup.
// Der Start-Vorhang ist ein ZStack-Overlay auf App-Ebene (zIndex über allem), nicht ein Cover:
// der Screenwechsel passiert sofort darunter.
// Die Anzeige ist eine eigene Scene/WindowGroup (iPad, externer Bildschirm) oder ein eigener Root-View.
```

---

## 1. Turnier-Hub (`tournament-hub`)

**Quelle:** `TournamentHub` `src/App.jsx:20689`, `HubBigCard` `src/App.jsx:20658`,
Verdrahtung `src/App.jsx:24116`.

### Zweck
Einstieg in alles, was mit Turnieren zu tun hat: neues Turnier anlegen,
beitreten, gespeicherte Schnellstarts antippen oder bearbeiten.

### Einstieg und Ausgänge
- Einstieg: Turnier-Knopf auf Home (runder Glasknopf „Turnier“).
- „Turnier starten“ → `tournament-setup` ohne Seed. Dort geht der Assistent
  automatisch auf.
- „Turnier beitreten“ → `remote` (JoinTournament).
- Schnellstart-Karte → `tournament-setup` mit `setupPreset = quickStartPreset(q)`.
  Der Assistent geht dann **nicht** auf.
- Stift auf Schnellstart → `QuickStartSheet` (bearbeiten).
- „+“-Karte → `QuickStartSheet` (neu).
- MatchBar: nur Home links.

### Layout von oben nach unten
Foto der Startseite als Hintergrund (`PhotoBackdrop`), Inhalt mit 22 px Seitenrand.

1. **`ScreenHeader`**: Schriftzug, Ressort „Spielen“ (Centauri, orange),
   Titel „Turnier“ (`HEAD_SERIF` 38 px), orange Haarlinie, Standfirst kursiv
   „Starten oder beitreten.“
2. **Zwei große Karten** (`HubBigCard`), untereinander, Abstand 12:
   - Glas, Radius 20, Innenabstand 20 oben/unten, 18 seitlich.
   - Links ein Icon-Kreis 52 px (Glas), Glyph weiß.
   - Titel Antiqua 22/700, darunter Text 13 px kursiv `T.t3`.
   - Rechts ein Chevron `›`.
   - Karte 1: „Turnier starten“ / „Americano oder Mexicano — du bist Host.“
   - Karte 2: „Turnier beitreten“ / „Mit PIN oder QR-Code.“
   - Eine dritte Karte „DNA Cup“ existiert im Code, ist aber ausgeblendet.
     Nicht nachbauen.
3. **`SectionRule` „Schnellstarts“**: Antiqua kursiv 25 px, Haarlinie
   darunter über die volle Breite. 30 px davor, 16 danach.
4. **Waagerechter Streifen** mit Scroll-Snap, ragt bis an die Bildschirmränder:
   - Karte 156 × 150, Glas, Innenabstand 16/15/15.
   - Oben `TournamentModeIcon` 34 px (Glyph des Formats, siehe 07).
   - Ressort „Sofort“ (Centauri 9,5 px, orange).
   - Label in Antiqua 20 px (aufrecht, keine Kursive auf Turnier-Karten).
   - Unterzeile 12,5 px `T.t3`: `quickStartSub(q, short=true)`, z. B.
     „12 Spieler · 3 Courts“. Die Kurzform lässt die Rundendauer weg, weil drei
     Angaben in eine dritte Zeile brechen.
   - **Stift** oben rechts: 30 × 30 px, Radius 9, 9 px vom Rand. Liegt als
     Geschwister über der Karte, nicht in ihr (Knopf im Knopf).
   - Am Ende: gestrichelte „+“-Karte, 132 px breit, Text „Schnellstart“ /
     „Eigenes Format“. Verschwindet ab `QS_MAX` = 12 Karten.
   - Einblenden: jede Karte `.fu` (aufsteigen und einblenden) mit Verzögerung
     `0,1 + i·0,03` s.

### Zustände
- Leere Schnellstart-Liste: nur die „+“-Karte. Die leere Liste wird
  gespeichert (`ritmo_quickstarts = []`), damit die vier Standardkarten nicht
  zurückkommen.
- Standardkarten beim ersten Start (`DEFAULT_QUICK_STARTS`, tournament.js):
  Americano 12 Spieler, Mixicano 8, „Wettkampf“ (Mexicano, Siege, 14 min) 8,
  „Feierabend“ 4. Details in 02.

### Daten
- R/W: `ritmo_quickstarts` (Liste, läuft beim Laden und Schreiben durch
  `normQuickStarts`).
- W (beim Antippen): `setupPreset` im App-State.

### SwiftUI
```swift
ScrollView {
  ScreenHeader(kicker: "Spielen", title: "Turnier", subtitle: "Starten oder beitreten.")
  HubBigCard(icon: .trophy, title: "Turnier starten", text: "Americano oder Mexicano — du bist Host.")
  HubBigCard(icon: .join,   title: "Turnier beitreten", text: "Mit PIN oder QR-Code.")
  SectionRule("Schnellstarts")
  ScrollView(.horizontal) {
    LazyHStack(spacing: 10) { ForEach(quickStarts) { QuickStartCard($0) }; AddQuickStartCard() }
      .scrollTargetLayout()
  }.scrollTargetBehavior(.viewAligned).contentMargins(.horizontal, 22)
}
.overlay(alignment: .bottom) { MatchBar(home: true) }
```
Die Karte ist ein `Button`; der Stift liegt per `.overlay(alignment: .topTrailing)`
als eigener `Button` darüber.

---

### 1.1 `QuickStartSheet`, Schnellstart anlegen oder ändern

**Quelle:** `src/App.jsx:4453`. Daten-Helfer in `src/tournament.js`
(`normQuickStart`, `quickStartSub`, `quickStartPreset`).

**Darstellung:** Bottom-Sheet (Portal am Body, Overlay `rgba(0,0,0,.7)` mit
Blur 4, Sheet `.slide-up` 0,56 s `--ease-ios`, Radius 20 oben, `maxWidth 480`,
Griff 36 × 4). Grund zweilagig (`linear-gradient(card,card), bg`), weil `card`
allein halbtransparent ist.

**Von oben nach unten:**
1. Ressort „NEUER SCHNELLSTART“ bzw. „SCHNELLSTART“ (Centauri 10, orange).
2. **Name**: Textfeld, max. 24 Zeichen, Platzhalter = Name des Formats.
   Darunter kursiv die berechnete Unterzeile (`quickStartSub(q)`, Langform
   „12 Spieler · 3 Courts · 12 min“).
3. „FORMAT“: Chips mit Modus-Glyph, je ein Chip je Format aus `FORMATS`
   (Online-Flag spielt hier keine Rolle).
4. „Spieler“ (4–32) und „Courts“ (1 bis `floor(players/4)`) als kleine
   Stepper (Knöpfe 38 px). Wird die Spielerzahl kleiner, werden die Courts
   mitgekappt.
5. „RUNDENDAUER“: `MinuteRuler` (1–60 min).
6. „WERTUNG“: zwei Pillen „Punkte“ / „Siege“ (gewählt weiß mit schwarzer
   Schrift).
7. Klebende Fußleiste: links **Löschen** (rote Kontur, 48 px breit, nur beim
   Bearbeiten), rechts **„Sichern“** (orange, schwarze Schrift).

**Rückfrage zum Löschen** (`ResetModal`, liegt im Overlay, deshalb fängt ein
Wrapper den Klick ab):
- Titel „Schnellstart löschen“
- Text „Die Karte verschwindet vom Home-Screen. Turniere, die du damit
  gestartet hast, bleiben.“
- Frage „„{label}" löschen?“
- Knöpfe „Löschen“ (rot) / „Behalten“.

**Schreibt:** `ritmo_quickstarts` (über `saveQuickStart(old,next)` bzw.
`deleteQuickStart(q)`, `src/App.jsx:23235`).

**Randfälle:** Gruppen (Mixicano) hängen am Format, es gibt keinen eigenen
Schalter. Ein Schnellstart setzt beim Start auch den Turniernamen vor.

**SwiftUI:** `.sheet` mit `.presentationDetents([.large])`,
`.presentationDragIndicator(.visible)`, `Form`-ähnlicher `ScrollView`,
`.safeAreaInset(edge: .bottom)` für die Fußleiste,
`.confirmationDialog` oder eigenes Alert-Sheet für die Rückfrage.

---

## 2. TournamentSetup, der freie Konfigurator (`tournament-setup`)

**Quelle:** `TournamentSetup` `src/App.jsx:9813`–`11017`, Verdrahtung
`src/App.jsx:24084`.

### Zweck
Ein langes Formular mit allen Einstellungen eines Turniers. Es hält **alle
States**, auch die des Assistenten: der Assistent ist nur eine zweite Ansicht
auf dieselben Werte. Schließen des Assistenten heißt deshalb „frei
weiterbauen“, nicht „abbrechen“.

### Einstieg
| Einstieg | Seed | Assistent geht auf? | Kopf |
|---|---|---|---|
| Hub „Turnier starten“, Live „Neues Turnier“ | keiner | ja, sofort deckend (`entrance=false`) | „Turnier erstellen“ |
| Schnellstart-Karte | `preset` | nein | „Turnier erstellen“ |
| Entwurf öffnen (Live-Liste) | `saved` (draft) | nein | „Entwurf“ |
| „Turnier bearbeiten“ (laufend oder Endstand) | `saved`, `isEdit` | nein | „Turnier bearbeiten“, Kinder schieben sich von rechts herein (`.push-in`, 36 px, 0,46 s `--ease-ios`) |
| Endstand „Neues Turnier“ | keiner | ja | „Turnier erstellen“ |

Seed-Regel: `seed = saved || preset`. Der Assistent öffnet nur bei
`!isEdit && !seed`.

### Startwerte ohne Seed
4 Spieler „Spieler 1“ bis „Spieler 4“, Format Americano, Rundendauer 10 min,
1 Court, `pauseMode 'mean'`, `pausePts 10`, `roundPrio 'variety'`,
`winMode 'points'`, kein Zeitfenster, `maxCourts 20`.

### Ausgänge
- **Start lokal** → `startLocal()` → `onStart(tourney)` → App vergibt
  `id = "t-<timestamp>"`, setzt den Start-Vorhang und springt sofort auf
  `tournament-play`.
- **Start online** → `createOnlineTournament(...)` → `online-lobby`.
  Fehler: „Konnte Tournament nicht erstellen.“
- **Entwurf** (Lesezeichen-Knopf, nur neu und lokal) → `saveTourneyDraft`:
  `draft:true`, Name „Entwurf dd.mm.yyyy“, falls leer; danach Live-Tab.
- **Änderungen übernehmen** (beim Bearbeiten) → Scope-Dialog (siehe 2.6) →
  `saveTourneyEdit(u, scope)` → zurück nach `tournament-play`.
- **✕ „Änderungen verwerfen“** (nur beim Bearbeiten) → Rückfrage (2.6) →
  zurück ohne zu speichern.
- **Home**.

### Layout von oben nach unten

#### 2.1 Kopf
`ScreenHeader`: Ressort „Konfigurator“, Titel je nach Einstieg (siehe
Tabelle), kein Standfirst.

#### 2.2 Schnellzugriff-Leiste
Vier gleich breite Kacheln in einer Reihe, Glas, je Kachel:
- oben der aktuelle Wert (12,5 px/800, `tabular-nums`)
- darunter das Label (10,5 px, `T.t3`)

| Kachel | Wert | Sheet-Inhalt |
|---|---|---|
| Spieler bzw. Teams | „8“ bzw. „4 Teams“ | `CountControl` mit Skala (Spieler 4–32, Teams 2–16) |
| Courts | „2“ | `QuickStepper` (große Zahl, −, +), ohne Skala |
| Zeit | „18:00–21:00“ oder „offen“ | `TimeDial` |
| Runde | „12 min“ | `MinuteRuler` mit dem Hinweis „Timer pro Runde — wische zur gewünschten Minute.“ |

Online-Modus: Spieler- und Zeit-Kachel fehlen (Spieler kommen per PIN,
das Zeitfenster gibt es online nicht).

Jede Kachel öffnet ein `QuickSheet` (Ressort „SCHNELLZUGRIFF“ bzw. das der
Kachel, keine Überschrift, orange Haarlinie, klebende Fußleiste „Fertig“
orange). Ein Schnellzugriff stellt **genau einen Wert**. Namen,
Court-Namen und Platzkarte bleiben im Formular.

#### 2.3 Karten des Formulars (Reihenfolge wie im Code)
Alle Karten sind `GLASS`, Radius 16–20, Innenabstand ca. 18, Kartentitel in
Antiqua 21 px.

1. **„Turnier-Assistent ›“**: „In 7 Schritten zum fertigen Turnier — mit
   Empfehlungen.“ Tippen öffnet den Assistenten (mit Einblenden).
2. **„Turniername“**: Textfeld, max. 40, Platzhalter
   „z. B. Sunset Americano, Fr“. Leer → beim Start „Turnier dd.mm.yyyy“.
3. **„Titelbild“**: `CoverPicker` (siehe 3.6).
4. **„Modus“**: Pillen „Lokal“ / „Online“ mit je einem Erklärsatz. Online nur,
   wenn das Format `online:true` hat (Mixicano nicht).
5. **„Format“**: Pillen je Format, ein Info-Knopf klappt
   „{Name} — Regeln“ auf (`FORMAT_RULES` aus tournament.js, derselbe Text wie
   in der Bibel). Bei Team-Formaten der Zusatz „ Feste Teams — unten trägst du
   sie als Paare ein.“ Darunter `MixOptions` (siehe 3.1).
6. **„Sieger-Modus“**: „Höchste Punkte“ / „Meiste Siege“. Darunter
   „Was bekommen Pausierende?“ mit denselben drei Wegen wie im Assistenten
   (Ausgleich / Eigener Wert / Nichts). Bei King of the Court stattdessen
   `KingCourtWertung`.
7. **„Zeitfenster“**: `TimeDial`, darunter Pillen „Längere Runden“ /
   „Jeder gegen Jeden“ (`roundPrio`) und ein Knopf „Empfehlung“, der eine
   Detailbox mit der Rundenempfehlung aufklappt (✕-Bereich schließt).
8. **„Rundendauer“** bzw. „Rundendauer, Empfehlung übernommen“:
   `MinuteRuler`.
9. **„Anzahl Courts“**: −/+, 1 bis 20 bzw. so viele, wie Viererfelder da sind.
10. **„Court-Namen“**: je Court ein Feld (Platzhalter „Court N“), `CourtFlip`
    für Einzel-Courts (nur Americano/Mexicano), darunter `CourtMap` editierbar.
11. **„Spieler“** bzw. **„Teams“**: Spielerliste bzw. `TeamRoster`, je Zeile
    zusätzlich ein Spielstil-Knopf (aria „Spielstil wählen“). Beim 5. Spieler
    läuft einmal eine Hinweis-Animation (`cardHint`). Knopf „Aus Screenshot
    übernehmen“ öffnet den Dateidialog direkt (Nutzergeste) und dann
    `PlayerScanSheet`.
12. Online: Karte „Spieler joinen via QR“ statt der Spielerliste.

**Fehlertexte unter der Spielerkarte (wörtlich):**
- „Mindestens 4 Spieler nötig“
- „Team {k} fehlt noch ein Partner.“
- „Mixed braucht mind. 2 Damen und 2 Herren (aktuell ♀ ×{a}, ♂ ×{b}).“
- „Mixicano braucht mind. 2 pro Gruppe (aktuell A ×{a}, B ×{b}).“

#### 2.4 MatchBar des Konfigurators
| Knopf | Wann | Verhalten |
|---|---|---|
| Home | immer | `goHome` |
| ✕ (aria „Änderungen verwerfen“) | nur `isEdit` | Rückfrage |
| Lesezeichen (aria „Als Entwurf speichern“) | neu und lokal | `onSaveDraft` |
| „Start“ (aria „Turnier starten“) bzw. ✓ (aria „Änderungen übernehmen“) bzw. „…“ (aria „Turnier wird erstellt“) | immer | gesperrt, solange `!canStart` oder ein Online-Turnier entsteht |

#### 2.5 Logik, die die UI betrifft
- `canStart = players.length >= 4 && teamOk && groupsOk`.
  `teamOk`: bei Team-Formaten gerade Zahl. `groupsOk`: bei Mixed bzw.
  Mixicano je Gruppe mindestens 2.
- `suggest`: Rundenempfehlung aus Zeitfenster, Spielern, Courts und
  `roundPrio` (Wechselzeit 3 min, Zielwerte bei `length` 18/14/30, bei
  `variety` 10/8/16). Formel in 03.
- Spieler-Funktionen: `addPlayer`, `addTeam`, `removeTeam`, `swapPlayers`,
  `dropLastTeam`, `setPlayerCount`/`setTeamCount` (schneiden am Ende ab wie
  das Minus), `capFirst` (erster Buchstabe groß). Gruppen werden neuen
  Spielern abwechselnd A/B vergeben. `addScannedPlayers` füllt zuerst die
  Platzhalter „Spieler N“.
- `startLocal()` schreibt den Namensverlauf `ritmo_player_history` (letzte 24
  Namen, für die Chips „Zuletzt dabei“), ruft `genRound(format, players, …)`
  für Runde 1 und übergibt:
  `name, cover, startTime, endTime, roundPrio, teams, players, format,
  winMode (KotC: 'position'), pauseMode, pausePts, mixed, groupMode,
  kingCourt, numCourts, courtNames, courtSingles, courtLayout,
  roundDurationMin, rounds:[r0], current:0, finished:false,
  timerSecsLeft: roundDurationMin*60, timerRunning:false, timerFinished:false`.

#### 2.6 Dialoge
**Änderungen verwerfen** (`ResetModal`):
- Titel „Änderungen verwerfen“
- Text „Das laufende Turnier bleibt so, wie es ist — Spieler, Format, Courts
  und Wertung werden nicht angefasst. Gespielte Runden und Ergebnisse sind
  ohnehin nicht betroffen.“
- Frage „Bearbeiten ohne Übernehmen verlassen?“
- Knöpfe „Verwerfen“ / „Weiter bearbeiten“.

**Änderungen anwenden** (Scope, mittiger Dialog, Glas, Radius 20, `maxWidth 360`,
Overlay zIndex 400):
- Titel „Änderungen anwenden“ (Antiqua 24)
- Text „Sollen die Änderungen schon für die aktuelle Runde gelten oder erst ab
  der nächsten? „Aktuelle Runde" mischt die laufende Runde neu (Paarungen &
  Courts werden neu gelost).“
- „Ab nächster Runde“ (orange, schwarz, 16/800) → `onSave(u,'next')`
- „Aktuelle Runde (neu mischen)“ (Glas) → `onSave(u,'current')`
- „Abbrechen“ (Textknopf, 13 px `T.t3`).

**Liest/schreibt:** alle Felder des Turniers außer `rounds`. Beim Bearbeiten
übernimmt `saveTourneyEdit` die Felder, auch `cover:null`, `pauseMode`,
`pausePts`. Bei Scope `current` wird die laufende Runde neu generiert.

### SwiftUI
```swift
struct SetupView: View {
  @State var model: SetupModel        // @Observable, hält alle Werte; der Assistent bekommt dasselbe Objekt
  @State var showWizard: Bool         // true bei frischem Turnier, ohne Animation
  var body: some View {
    ScrollView { QuickAccessRow(model); WizardCard(); NameCard(); CoverCard(); ModeCard(); FormatCard(); ... }
      .safeAreaInset(edge: .bottom) { MatchBar(...) }
      .fullScreenCover(isPresented: $showWizard) { TournamentWizard(model: model) }
      .transaction { if model.isFreshAutoOpen { $0.disablesAnimations = true } }
  }
}
```
Den Assistenten beim automatischen Öffnen **ohne** Animation präsentieren
(`Transaction(animation: nil)` bzw. `disablesAnimations`), damit kein
Formular durchblitzt.

---

## 3. TournamentWizard, der Assistent

**Quelle:** `TournamentWizard` `src/App.jsx:9159`–`9790`.

### Rahmen
- Vollbild-Overlay (zIndex 300) über dem Konfigurator, Foto mit `dim .45`.
  Klasse `.fi` (Einblenden) nur, wenn `entrance` gesetzt ist.
- **Kopf** (oben, mit Safe-Area):
  - Links: Ressort „Turnier-Assistent“ (Centauri 12, orange), darunter
    „Schritt {n} von 7“ (Grotesk 12,5, `T.t3`; Ziffern nie in Centauri).
  - Rechts: ✕ 40 px Glaskreis, aria „Assistent schließen“. Schließt nur den
    Assistenten, alles bleibt im Formular stehen.
  - Darunter **7 Segmente** nebeneinander, 3 px hoch, Lücke ca. 4 px, erledigte
    und aktueller orange, offene `T.glassSep`, Übergang `background .3s`.
- **Inhalt**: scrollend, `key = step`, jeder Schritt blendet mit `.fu` ein.
  Schritt-Titel `HEAD_SERIF` 34 px, Standfirst 14 px kursiv `T.t3`.
- **Fußleiste** (ohne eigenen Grund, über dem Foto):
  - „‹ Zurück“: Glas, gelbe Schrift (`T.yellow`), Höhe 54, `flex 1`. In
    Schritt 1 nicht vorhanden bzw. inaktiv.
  - „Weiter ›“ bzw. im letzten Schritt „Turnier starten ›“: orange, schwarze
    Schrift, Schatten `oGlow`, `flex 2`. Inaktiv: `T.glassHi`, gedimmt.
  - Start gibt `buzz(18)`.

### Validierung je Schritt
| Schritt | Weiter erlaubt, wenn |
|---|---|
| 1 Format | immer |
| 2 Spieler/Teams | ≥ 4 Spieler, alle Namen gefüllt, Teams vollständig, bei Mixed/Mixicano ≥ 2 je Gruppe |
| 3–6 | immer |
| 7 Zusammenfassung | `canStart` |

### 3.1 Schritt 1: Format
- Titel „Welches Format passt zu euch?“
- Standfirst „7 klassische Modi — von locker gemischt bis K.-o.-Bracket.“
- **Kacheln** im Zweierraster, Abstand 10, `minHeight 158`; die siebte (K.-o.)
  über die volle Breite, Höhe 112.
  - Oben links der Modus-Glyph (`TournamentModeIcon`, 28 px) in einem Kreis;
    aktiv orange, sonst `T.t3`.
  - Oben rechts ggf. eine Plakette: „BELIEBT“ (Americano), „FESTE TEAMS“
    (Team-Formate), „MIXED“ (Mixicano).
  - Unten der Name (Grotesk 19, ab 13 Zeichen 16,5, damit
    „Team-Americano“ nicht umbricht) und der Kurztext (zweizeilig,
    abgeschnitten).
  - Gewählt: Glas mit oranger Kontur und Schein, `aria-pressed=true`. Kein Haken.
- Namen und Kurztexte: `FORMATS` in `src/tournament.js:375` (und
  `content/formats.json`).
- Darunter **`MixOptions`** (`src/App.jsx:9076`):
  - Bei **Americano** und **King of the Court** (`MIXED_FORMATS`) ein
    Schalter „Mixed“ mit dem Satz „Jedes Team eine Dame und ein Herr —
    Geschlecht per Knopf neben dem Namen.“ Schalter 44 × 26, Knopf 20 px,
    Übergang `left .2s var(--ease-out-soft)`, an = orange.
  - Bei **Mixicano** ein Segment „Damen / Herren“ | „Gruppen A / B“ mit
    dem jeweiligen Satz:
    - Gruppen A/B: „Zwei freie Gruppen, z. B. stark/schwach — jedes Team
      bekommt eine Person aus A und eine aus B.“
    - Damen/Herren: „Jedes Team eine Dame und ein Herr — das Geschlecht
      stellst du per Knopf neben dem Namen ein.“
- **W:** `format`, `mixed`, `groupMode`.

### 3.2 Schritt 2: Spieler bzw. Teams
- Titel „Wer spielt mit?“ bzw. bei Team-Formaten „Welche Teams spielen?“
- Standfirst „Mindestens 4 Spieler — Enter springt zum nächsten Namen.“ bzw.
  „Mindestens 2 Teams — die Paare bleiben das ganze Turnier zusammen.“
- **`CountControl`** (siehe 07): große Zahl, −/+, Skala bis an den
  Bildschirmrand (`bleed 22`). Spieler 4–32, Teams 2–16. Ziehen nach links
  erhöht, `buzz(3)` je Wert. Hinweis darunter, je nach Lage:
  - „Unter vier Spielern lässt sich keine Runde auslosen.“
  - „Zwei Teams pro Court — …“ (Team-Formate)
  - „Vier pro Court — wie viele Courts ihr habt, kommt im nächsten Schritt.“
- Pille **„Aus Screenshot übernehmen“** unter dem Zähler → Dateidialog →
  `PlayerScanSheet` (siehe 3.8).
- Chips **„Zuletzt dabei“**: höchstens 8 Namen aus `ritmo_player_history`,
  die noch nicht in der Liste stehen, je Chip „+ Name“. Tippen ersetzt den
  ersten Platzhalter bzw. hängt an.
- **Spielerliste** (Einzelformate), je Zeile:
  - `GlassOrb` 32 px mit der Nummer (Stelle in der Liste).
  - Ressort „SPIELER“ klein darüber, Namensfeld 17/600 auf einer Linie.
    Fokus wählt den Text aus (Platzhalter „Spieler N“ wird geleert) und färbt
    die Linie orange. Enter springt ins nächste Feld, im letzten legt es einen
    neuen Spieler an.
  - Bei Mixed bzw. Mixicano rechts `GroupBtn` 34 px: ♀ orange / ♂ blau bzw.
    „A“ / „B“, aria „Dame – wechseln“ usw.
  - × 34 px entfernt; ebenso Wischen nach links (`SwipeableRow`), gesperrt
    bei ≤ 4 Spielern.
  - Neue Zeilen fliegen von links ein (`flyIn` 0,42 s, −56 px), entfernte nach
    rechts hinaus und klappen zu (`flyOut` 0,4 s, +84 px). Gelöscht wird erst
    nach der Animation. Was beim Betreten schon stand, fliegt nicht.
  - Am Ende ein Plus-Kreis 32 px.
  - Namen sind auf `NAME_MAX` = 10 Zeichen begrenzt (`shortenName` behält
    den Vornamen).
- **Teams** (Team-Americano, Team-Mexicano, K.-o.): `TeamRoster`
  (`src/App.jsx:8943`):
  - Je Team eine Glaskarte, Radius 18, Innenabstand 12/14/8.
  - Links `TeamPhotoPick` 56 px (Kamera-Glyph, Dateidialog am Label,
    Bild auf 320 px, × entfernt).
  - Ressort „Team“ + Nummer (orange), Feld „Teamname (optional)“ in
    Antiqua 20, max. 22 Zeichen.
  - × 26 px oben rechts, nur bei mehr als 2 Teams.
  - Zwei Spielerzeilen mit Kugel 32. **Tauschen**: Kugel antippen
    (`scale 1.08`, oranger Ring, `buzz(5)`), dann eine zweite (auch in einem
    anderen Team) → die Spieler tauschen (`buzz(10)`). Zweiter Tipp auf
    dieselbe Kugel hebt auf (`buzz(4)`). Hinweis: „Zwei Kugeln antippen tauscht
    die Spieler — auch zwischen Teams.“ bzw. während der Auswahl „Jetzt die
    Kugel antippen, mit der getauscht wird.“
  - Ungerade Zahl: letzte Karte zeigt „+ Partner“ (gestrichelt orange) statt
    des zweiten Namens. „+ Team“ ist solange weg.
- **Fehler:** „Team {k} fehlt noch ein Partner.“
- **Gruppenzeile** bei Mixed: „Mixed: ♀ Damen ×{a}, ♂ Herren ×{b} — mind. 2 pro
  Seite nötig. Jedes Team = eine Dame + ein Herr — per Knopf neben dem Namen.“
- **W:** `players[]` (id, name, group, style), `teams[]` (`{name, photo}` je
  Paar-Position, nicht am Spieler).

### 3.3 Schritt 3: Courts
- Titel „Wie viele Courts?“
- −/+ je 52 px, Zahl 52 px, darunter „Court“ bzw. „Courts“. Höchstwert 20
  bzw. so viele Viererfelder, wie Spieler da sind.
- „Court-Namen (optional)“: je Court ein Feld 44 px hoch, Platzhalter
  „Court N“. Rechts daneben `CourtFlip` (58 × 38, 3D-Dreher 0,45 s,
  Seiten „2v2“ / „1v1“ orange, Titel „Einzel-Court — tippen für Doppel
  (4 Spieler)“), nur bei Americano und Mexicano.
- „Anordnung auf der Anlage“ mit dem Satz „Legt die Plätze so, wie sie bei
  euch liegen — im laufenden Turnier kannst du die Platzkarte zum Filtern
  nutzen.“ und `CourtMap` editierbar: Platz antippen, dann das Zielfeld; ein
  belegtes Ziel tauscht; Knopf „Drehen“ dreht den gewählten Platz. Hinweise
  „Platz antippen, dann das Feld, auf das er soll.“ bzw. „{Name} — Feld
  wählen“. Kein Drag.
- Bei King of the Court erscheint die King-Court-Wahl erst in Schritt 6.
- **W:** `numCourts`, `courtNames[]`, `courtSingles[]`, `courtLayout[]`.

### 3.4 Schritt 4: Zeit
- Titel „Wann spielt ihr?“
- Standfirst „Zeiger ziehen — Hell = Start, Orange = Ende. Aus dem Fenster
  leitet RITMO im nächsten Schritt Rundenzahl und -dauer ab.“
- `TimeDial` (`src/App.jsx:8611`): Zifferblatt 24 h, 15-Minuten-Raster,
  Start-Zeiger hell, End-Zeiger orange, Bogen dazwischen orange. Tippen zieht
  den nächstgelegenen Zeiger. `buzz(6)` beim Aufsetzen, `buzz(3)` je Wert.
  Vorgabe 18:00–21:00. Darunter Ablesezeile 41 px/400 (Start hell, Ende
  orange), eine Dauer-Pille und eine Schnellwahl der Dauer
  (30/60/90/120/150/180/240 min, je zwei kürzer und länger als aktuell).
- Ohne Fenster: „Ohne Zeitfenster läuft das Turnier einfach Runde für Runde
  weiter — du beendest es manuell.“
- **W:** `startTime`, `endTime` (`"HH:MM"` oder leer).

### 3.5 Schritt 5: Runden & Regeln
- Titel „Runden & Regeln“, Standfirst „Der Rhythmus des Turniers —
  Rundenlänge, Paarungen und der Umgang mit Pausen.“
- **„Rundendauer“**: `MinuteRuler` (1–60). Darunter eine Empfehlungsbox,
  antippbar:
  - „Empfehlung: ≈ {r} Runden à {t} Min — jede:r spielt ~{g} Matches und
    pausiert ~{p}×. Tippen zum Übernehmen.“ (nach Übernahme
    „Empfehlung übernommen: …“, der Pausen-Teil fehlt, wenn niemand pausiert)
  - Ohne Zeitfenster: „Für eine Empfehlung im Schritt davor ein Zeitfenster
    setzen.“
- **„Paarungen“** (`roundPrio`): zwei Karten „Jeder mit jedem“ (`variety`)
  und „Längere Runden“ (`length`), je mit einem Satz.
- **„Wenn jemand pausiert“** (nicht bei King of the Court): Pillen
  „Ausgleich“ (`mean`), „Eigener Wert“ (`fixed`), „Nichts“ (`none`), darunter
  ein Erklärsatz je Modus. Bei „Eigener Wert“ ein Stepper mit Eingabefeld
  (orange 26/900, 0–999) und dem Wort „Punkt“ bzw. „Punkte je Pause“.
  Wenn niemand pausieren wird: „Bei {P} Spielern auf {C} Courts pausiert
  voraussichtlich niemand.“
- **W:** `roundDurationMin`, `roundPrio`, `pauseMode`, `pausePts`.

### 3.6 Schritt 6: Wertung
- Titel „Wie wird gewertet?“
- Standfirst „Bestimmt, wonach das Leaderboard sortiert.“ bzw. bei King of
  the Court „Bei King of the Court entscheidet der King Court.“
- **Zwei Karten** (nicht bei KotC), gewählt mit oranger Kontur, Schein und
  Radio-Punkt 18 px:
  - „Punkte zählen“ / „Jeder gewonnene Punkt zählt fürs Ranking — der
    Americano-Klassiker.“
  - „Siege zählen“ / „Nur Match-Siege zählen — einfach & klar.“
  - Hinter jeder Karte ein Zeichen (`WinModeDeco`): Punktmatrix „21“ bzw. ein
    Haken aus drei Knoten, Weiß 26 %, gewählt 42 %.
- **King of the Court** stattdessen `KingCourtWertung` (`src/App.jsx:9139`):
  - Karte „Position auf dem Court“: „Keine Punkte, keine Siege: es gewinnt das
    Team, das in der letzten Runde auf dem King Court gewinnt. Dahinter zählt
    die Position — Verlierer King Court, Sieger des nächsten Courts und so
    weiter.“
  - Frage „Welcher Court ist der King Court?“, Pillen „♛ {Court-Name}“
    (`KingCourtPicker`).
  - Fußnote „Wer dort gewinnt, bleibt; wer verliert, steigt ab. Die übrigen
    Courts folgen in ihrer Reihenfolge.“
- **„Turniername (optional)“**: max. 40, Platzhalter „z. B. Sunset Americano, Fr“.
- **„Titelbild (optional)“**: `CoverPicker` (`src/App.jsx:8840`):
  - Vorschau 16:9, Radius 20, der Name darauf in Caslon 22 (`T.fontCard`),
    ✕ 34 px entfernt.
  - Leer: „Kein Titelbild — die Karte bleibt schlicht.“
  - Darunter quadratische Kacheln (Radius 12) der mitgelieferten Motive
    (`COVERS`, siehe `content/covers.json`), gewählt mit 2-px-Ring orange,
    und eine „+“-Kachel für ein eigenes Foto (Bild auf 800 px, JPEG,
    ohne EXIF).
  - Hilfstext „Eigenes Foto oder eins der RITMO-Motive.“,
    Fehler „Bild konnte nicht geladen werden.“
- **W:** `winMode`, `kingCourt`, `name`, `cover`.

### 3.7 Schritt 7: Zusammenfassung
- Titel „Alles bereit?“, Standfirst „Kurz prüfen — jeden Punkt kannst du noch
  anpassen.“
- Eine Glaskarte, je Zeile Label links, Wert rechts, daneben ein Knopf
  „Ändern“, der in den Schritt springt:

| Zeile | Wert |
|---|---|
| Format | Formatname, bei Mixed „ · Mixed“ |
| Spieler | Zahl bzw. „{n} Teams“ |
| Courts | Zahl |
| Zeit | „18:00–21:00  ·  3 Std“ oder „offen“ |
| Runden | „{m} Min“ |
| Pausen | „mit Ausgleich“ / „{n} Punkt(e) je Pause“ / „ohne Ausgleich“ |
| Wertung | „Punkte“ / „Siege“ / „Position · King: {Court}“ |
| Name | Name oder „—“ |

- Plan-Box: „Plan: ≈ {r} Runden à {t} Min auf {c} Court(s), {s} pausieren pro
  Runde.“
- Fußleiste: „Turnier starten ›“.

### 3.8 `PlayerScanSheet`, Namen aus Screenshot
**Quelle:** `src/App.jsx:7888`, OCR in `src/ocr.js` (siehe 04).

- Bottom-Sheet am Body, `maxHeight 86vh`, zweilagiger Grund.
- Kopf: Ressort „AUS SCREENSHOT“, Titel je Phase, orange Haarlinie.
- Der Dateidialog geht im **Aufrufer** auf; das Sheet bekommt die Dateien
  (bis 6) als `initialFiles` und startet direkt im Lesen. iOS: `PhotosPicker`
  mit `maxSelectionCount: 6`, danach das Sheet.
- **Lesen** (`work`): Titel „Wird gelesen“, Schritt „Erkennung wird
  vorbereitet“ bzw. „Namen werden gelesen“, „Bild x/y“, `LoadBar` mit Stand.
  Darunter: „Gelesen wird auf dem Gerät — die Bilder verlassen es nicht. Beim
  ersten Mal werden einmalig rund 4 MB Erkennungsdaten geladen.“ (iOS: Vision
  `VNRecognizeTextRequest`, Satz zum Download entfällt.)
- **Liste** (`list`): Titel „{n} Namen gefunden“ bzw. „1 Name gefunden“,
  Zähler „{nOn} von {n} ausgewählt“, Sammelknopf „Alle“ / „Keinen“, je Name
  ein Haken-Kreis 26 px und ein editierbares Feld 17/600. `buzz(12)` beim Fund.
- **Nichts gefunden**: Titel „Nichts gefunden“, Text „Auf dem Bild war keine
  Namensliste zu erkennen. Ein engerer Ausschnitt, in dem die Namen groß und
  gerade stehen, klappt meistens.“ (`buzz(6)`)
- **Fehler** (`pick`): Titel „Spieler aus Screenshot“, Text
  „Der Screenshot konnte nicht gelesen werden.“, Knopf „Screenshots auswählen“,
  Hinweis „Bis zu 6 Bilder auf einmal.“
- Fußleiste: „Neues Bild“ und „{n} übernehmen“ (orange) bzw. „Nichts gewählt“
  (grau). Übernehmen `buzz(14)`.
- Wischen nach unten schließt nur, wenn die Liste beim Aufsetzen ganz oben
  steht (`useSheetDrag`, siehe 07).

### SwiftUI für den Assistenten
```swift
struct TournamentWizard: View {
  @Bindable var model: SetupModel
  @State private var step = 0
  var body: some View {
    ZStack { PhotoBackdrop(dim: 0.45)
      VStack(spacing: 0) {
        WizardHeader(step: step, total: 7, onClose: dismiss)
        ScrollView { stepView.id(step).transition(.opacity.combined(with: .offset(y: 8))) }
        WizardFooter(back: step > 0 ? { step -= 1 } : nil,
                     next: step < 6 ? { step += 1 } : start,
                     title: step < 6 ? "Weiter ›" : "Turnier starten ›",
                     enabled: model.canAdvance(from: step))
      }
    }
  }
}
```
Schritte als eigene Views (`FormatStep`, `PlayersStep`, `CourtsStep`, `TimeStep`,
`RulesStep`, `ScoringStep`, `SummaryStep`). Keine `TabView(.page)`: Wischen
zwischen Schritten gibt es nicht, nur die Knöpfe.

---

## 4. Der Turnier-Start-Vorhang (`TournamentStartSplash`)

**Quelle:** `TournamentStartSplash` `src/App.jsx:13993`, `TennisOrb`
`src/App.jsx:13861`.

### Zweck
Ein Vorhang von gut einer Sekunde zwischen „Start“ und Runde 1. **Der
Screenwechsel passiert sofort**, der Vorhang deckt ihn nur zu. Die App wird
nicht künstlich langsamer.

### Ablauf
- Overlay zIndex 800 über allem, Foto der Startseite mit `dim .5`.
- Oben der Schriftzug (`ritmo-lettering.png`, 150 px breit).
- Mitte: `TennisOrb` 104 px. Phase 1 dreht er (`SPLASH_SPIN` = 820 ms),
  Phase 2 holt er aus und schießt auf den Betrachter zu (`SPLASH_FLY` = 560 ms,
  Drehgeschwindigkeit 3,4).
  - Keyframes `ballLaunch`: bis 26 % auf `scale .78` (ausholen), dann auf
    `scale 17` (fliegt durch den Bildschirm).
  - Der Vorhang blendet aus (`splashFade`, 336 ms, Verzögerung 190 ms ab
    Beginn der Flugphase).
- Unter dem Ball nur das Wort „Aufschlag“. Kein Turniername, kein Satz,
  kein Ladebalken.
- Reduzierte Bewegung: ein Standbild, kurz.

### Der Orb
- Kugel aus ca. 1100 Punkten auf einem **Fibonacci-Gitter**, je Bild gedreht,
  perspektivisch projiziert (Kameraabstand `D = 3.1`, Kippung 0,42 rad), von
  hinten nach vorn gezeichnet: vorn groß und hell, hinten klein und matt.
- Die Naht ist die echte Tennisball-Kurve als eigene dichte Punktreihe
  (orange): `x = a·cos t + b·cos 3t`, `y = a·sin t − b·sin 3t`,
  `z = c·sin 2t` mit `a = 0.7`, `b = 0.3`, `c = 0.9165` (`a + b = 1`,
  `c = 2·√(ab)` → liegt exakt auf der Einheitskugel). Feldpunkte näher als
  0,085 an der Naht fallen weg.
- Canvas, keine Einzel-Views.

### Daten
Liest nichts aus dem Turnier. Wird in `App()` beim Start gesetzt und ruft
`onDone` nach Ende auf.

### SwiftUI
```swift
TimelineView(.animation) { ctx in
  Canvas { g, size in drawOrb(g, size, t: ctx.date.timeIntervalSince(start), points: fib, seam: seam) }
}
.frame(width: 104, height: 104)
.scaleEffect(launchScale)          // .78 → 17 per keyframeAnimator
```
`keyframeAnimator` (iOS 17) für Ausholen und Flug, `.opacity` für den Vorhang.
Farben als `Color` direkt, keine CSS-Variablen (in der Web-Fassung mussten
sie per `getComputedStyle` aufgelöst werden).

---

## 5. Das laufende Turnier (`tournament-play`)

**Quelle:** `TournamentPlay` `src/App.jsx:14623`–`15703`.

### Zweck
Der Arbeitsplatz des Hosts während des Turniers: Uhr, Courts, Ergebnisse
eintragen, Aufstellung ändern, Tabelle ansehen, nächste Runde starten,
teilen, beenden.

### Einstieg und Ausgänge
- Einstieg: nach Start (über den Vorhang), aus der Live-Liste („Weiter ›“
  auf der Karte), aus der Online-Lobby (Host), aus dem Endstand
  („Turnier bearbeiten“, dann `finished:false`, letzte Runde).
- Ausgänge: Home, Pokal-Knopf im Kopf → Live-Tab, „Turnier beenden“ →
  `EndReviewSheet` → `tournament-leaderboard`, „Turnier bearbeiten“ →
  `tournament-setup` (isEdit).

### Lokale Zustände
| State | Bedeutung |
|---|---|
| `tab` | `'round'` (Courts) oder `'board'` (Tabelle) |
| `carIdx` | Court im Bild (Karussell) |
| `mapOpen` | Platzkarte-Overlay offen |
| `pauseOpen` | Pause-Dialog offen |
| `toolsOpen` | Werkzeug-Fach offen, schließt nach 4,5 s von selbst |
| `nextOpen` | Danach-Fach der Timer-Karte offen |
| `layoutEdit` | Platzkarte im Bearbeiten-Modus |
| `pendingSubs` | Online: eingereichte Ergebnisse der Spieler |

Ein Rundenwechsel setzt `carIdx = 0`, schließt Platzkarte und Danach-Fach.

### 5.1 Hintergrund und Kopf
- Foto mit `dim .32`.
- **`ScreenHeader`** mit `titleFs 28` (statt 38) und ohne Haarlinie
  (`rule={false}`):
  - Ressort: „Turnier“
  - Titel: Turniername
  - Statuszeile **aufrecht** (`subtitleItalic={false}`), Teile durch senkrechte
    Haarlinien getrennt: „{Format} | Runde {n} | {K.-o.-Phase} | Bis {HH:MM} Uhr“.
    K.-o.-Phase nur bei K.-o., „Bis …“ nur mit Zeitfenster.
  - Rechts ein runder Pokal-Knopf 46 px → Live-Tab.

### 5.2 Die Timer-Reihe
Eine Reihe aus drei Elementen:

**a) Timer-Karte** (links, `flex 1`):
- **Ruhezustand** (nie gestartet): Glas, Radius 16. Links ein Play-Knopf
  40 px, rechts die Zeit (Grotesk 30/800, weiß).
- **Laufend oder pausiert** (ab dem ersten Start): die Karte morpht zur
  **Kapsel** (`TimerCapsule`-Optik), Übergang `.5s var(--ease-out-quint)`:
  schwarz, ganz rund, Knopf getönt mit orangem Glyph (Pause bzw. Play).
  Vor der Zahl das Wort „Timer“ (klein, Centauri). Zeit Grotesk 32/300,
  orange; pausiert mit Deckkraft .6.
  - Neben dem Hauptknopf **wächst** ein Zurücksetzen-Knopf auf 34 px heraus
    (Breite 0 → 34). Er stellt die volle Rundenzeit angehalten wieder her
    (`resetTimer`), danach ist die Karte wieder im Ruhezustand. Das Wort
    „Timer“ klappt dafür weg.
- **Zeit um**: „Zeit um“ in Rot, Zahl rot „0:00“, kein Zurücksetzen-Knopf (der
  Hauptknopf trägt den Neustart).
- **Tippen auf die Karte** (nicht auf den Knopf) klappt das **Danach-Fach**
  auf: die Uhr tritt ganz beiseite, samt Knöpfen. An ihrer Stelle steht
  „Danach“ (Ressort) und „Runde {n+2}“, ein Chevron dreht um ±90°, der runde
  Knopf trägt die Stoppuhr und führt zurück. Aufgeklappt bleibt die Karte
  Glas.
- Uhr: 1-s-Intervall, schreibt `timerSecsLeft`; bei 0 → `timerFinished:true`,
  `timerRunning:false`, `playRing(ringId)`.

**b) Ansicht-Umschalter** 58 × 58: Glas mit Tabellen-Glyph weiß; aktiv
(`tab==='board'`) weißer Grund, schwarzer Glyph.

**c) Historie-Knopf** 58 × 58: Glas, Uhr-mit-Pfeil-Glyph → `RoundHistorySheet`.

**Danach-Fach** (unter der Reihe, schiebt den Inhalt nach unten):
- Höhe gemessen, nicht geschätzt; Übergang `max-height .32s
  cubic-bezier(.2,.8,.2,1)`; ab 320 px scrollt es in sich.
- Inhalt: **genau** `tourney.nextPreview.round` (dieselbe Auslosung, die
  `nextRound()` später spielt). Je Court eine Zeile: Court-Name, Paar A,
  „VS“, Paar B. Am Ende eine Zeile „Pause“ mit den Namen.
- Ohne Vorschau, wörtlich:
  - Vorschau-Format, aber noch nicht gerechnet: „Die nächste Runde wird
    ausgelost, sobald diese hier abgerechnet ist.“
  - Mexicano, Team-Mexicano, K.-o., King of the Court: „In diesem Format
    hängen die Paarungen an den Ergebnissen dieser Runde — sie stehen erst am
    Rundenende fest.“
- Vorschau-Formate: `PREVIEWABLE_FORMATS = {americano, teamamericano, mixicano}`
  (`src/App.jsx:14621`). Die Vorschau wird gerechnet, sobald eine Runde läuft,
  und unter `tourney.nextPreview = {forRound, round}` gespeichert.

### 5.3 Online-Host-Elemente (nur `isOnline`)
Vor den Courts:
- **„Score-Anfragen ({n})“** (Antiqua 21, Karte mit oranger Kontur 1,5 px),
  je Anfrage eine `PendingSubmissionRow` (`src/App.jsx:12993`):
  - „Court {n}, von **{Name}**“ (11 px), darunter „A & B vs C & D“.
  - Zwei Zahlenfelder (vom Host änderbar), ✓ 38 px grün (Bestätigen,
    `buzz(18)`, schreibt das Ergebnis auf den Court und bestätigt ihn),
    ✕ 30 px rot (Verwerfen).
- **`ReadyCheckHostCard`** (`src/App.jsx:13060`):
  - Inaktiv: gestrichelte Karte „Vor Rundenstart Bereitschaft der Spieler
    abfragen?“ + Knopf „Ready-Check senden“.
  - Aktiv: „Ready-Check läuft“ (orange) bzw. „Alle bereit ✓“ (grün),
    „{bestätigt} / {gesamt}“, je Spieler ein Chip („✓ Name“ grün oder grau),
    Textknopf „Ready-Check beenden“.

### 5.4 Das Court-Karussell (`tab === 'round'`)
- Die Court-Karten stehen **nebeneinander**: jede Karte
  `calc(100% − 22px)` breit, Lücke 10, Reihe ragt bis an den Rand
  (`margin 0 −22px`, `padding 0 14px`, `scrollPaddingLeft 14`), Snap auf den
  Kartenanfang. Die nächste Karte schaut rechts herein.
- Darunter **Punkte je Court**: aktiv 18 px breit orange, bestätigt hell
  (Deckkraft .55), offen gedimmt (.2). Antippbar (springt zum Court).
- Bei K.-o.: unter den Karten „Wartet (K.-o.): {Teams}“ für Teams mit Freilos.
- Darunter, wenn alle Courts bestätigt sind: breiter Knopf
  **„Nächste Runde ›“** (orange). Seine Sichtbarkeit wird per
  `IntersectionObserver` (Root = Scroll-Container, Schwelle 0,9) gemessen und
  steuert den Pfeil in der MatchBar (5.9).

### 5.5 Die Court-Karte (`TournamentCourtCard`)
**Quelle:** `src/App.jsx:13324`, Regler `PtsSlider` `src/App.jsx:13302`.

Glas, Radius 24; bestätigt mit oranger Kontur. Einblenden gestaffelt
(60 ms je Court-Index).

**Kopf:**
- Links der Court-Name als Kartentitel (Antiqua 24, max. 190 px, Ellipse),
  ggf. dahinter Pille „1V1“ (Einzel-Court) und Plakette „King“ (King of the
  Court, Stufe `lvl === 0`).
- Rechts die Plakette „✓ Fertig“ (grün, nur bestätigt) und der Stift 30 px
  (Radius 9) → `LineupEditSheet`.
- Kein „• LIVE“, kein Court-Emoji.

**Raster:** `MatchSlotGrid` (siehe 07) mit `avatar 38`, `slotPad 8px`,
`heads={false}`, `netW 48`:
- Team A links, Team B rechts, je zwei Reihen (eine bei Einzel-Court),
  `GlassOrb` mit Spielernummer und Name darunter (13 px).
- Feste Teams: eine Reihe je Seite mit Teamfoto (`TeamBadge`), Teamname
  (Antiqua, bis drei Zeilen) und den Spielern klein darunter.
- Neben dem Netz in jeder Hälfte die Punktzahl (`innerA`/`innerB`), je
  Feld 60 px breit, Grotesk 42/300. Offen: aktuelle Zahl oder „–“.
  Bestätigt: Gewinner in Orange.
- **Netz-Kreis** (40 px) auf der Kreuzung von Netz und Reihentrenner:

| Zustand | Darstellung |
|---|---|
| nichts eingetragen | Tennisball-Glyph weiß, Glaskreis |
| Regler stehen, nicht bestätigt | Tennisball orange, oranger Rand |
| bestätigt | „✓“ schwarz auf Orange, einmal `court-net-pop` (kurzes Aufploppen) |

  Der Kreis ist **kein Knopf** (`role="img"`).

**Regler** (offen und bestätigt sichtbar):
- Zwei Zeilen, dazwischen ein dünnes Netz (`NetStrip`).
- Oben „TEAM A“ (Centauri) und die Zahl rechts; Regler orange mit
  orangem Daumen-Ring. Unten „TEAM B“, Regler weiß.
- Bereich 0 bis `scoreMax` (Vorgabe 40). Striche je Punkt, lange alle 5.
  Leiste 7 px, Daumen 32 px. Jeder Wert `buzz(3)`.
- Ist eine Seite `null`, steht ihr Daumen gedimmt auf 0 und die Zahl ist „–“.
  Ein Regler reicht zum Bestätigen: die andere Seite zählt dann als 0.
- Darunter „GESAMT {s1+s2} Punkte“ (reine Ablesung).
- `touch-action: pan-y`: senkrechtes Wischen scrollt.

**Knopf unter den Reglern** (breit, ca. 48 px hoch, 16 px):
| Zustand | Text | Stil |
|---|---|---|
| nichts eingetragen | „Regler ziehen, um einzutragen“ | grau, inaktiv |
| eingetragen | „{s1} : {s2} bestätigen ›“ | orange, schwarz |
| bestätigt | „✓ {s1} : {s2} bestätigt · ändern“ | Kontur; Regler gesperrt |

Bestätigt klappt **nichts** ein: Regler, Netz und Gesamt bleiben, nur gesperrt.
Sonst spränge die Liste.

Darunter ggf. ein Tier-Chip (RITMO DNA, wenn alle vier einen Spielstil haben).

**Schreibt:** `rounds[current].courts[i].s1/s2` (`updateScore`),
`.done` (`confirmCourt` schaltet um und schreibt `s1/s2 ?? 0` fest). Beim
ersten Bestätigen wird das Match einmal ins Match-Log geschrieben (Flag
`logged` am Court).

### 5.6 `LineupEditSheet`, Aufstellung ändern
**Quelle:** `src/App.jsx:13140`.

- Bottom-Sheet. Titel „Aufstellung“, Plakette „Court N“, Text „Tippe einen
  Slot, um den Spieler zu tauschen — auch gegen pausierte Spieler.“
- Zwei Gruppen „Team 1“ / „Team 2“ (bei Einzel-Court „Spieler 1“ /
  „Spieler 2“), je Slot eine Zeile mit Kugel und Name.
- Tipp auf einen Slot → Auswahlansicht „Spieler wählen, Team 1“: alle
  Spieler des Turniers mit Status rechts („Pause“ oder „Court N“).
- Tausch ist immer 1:1: spielt der Gewählte woanders, tauschen beide;
  kommt er aus der Pause, geht der Ersetzte in die Pause. Die Pausenliste
  wird danach neu berechnet (`assignPlayer`).
- „Fertig“ schließt.
- **W:** `rounds[current].courts[*].t1/t2`, `rounds[current].sitOut`.

### 5.7 Die Tabelle (`tab === 'board'`)
- Eine Glaskarte, je Spieler eine `LbRow` (siehe 07):
  `Platz | Name + „{S} S · {N} N · {P} P“ | Wertung`.
  - Platz Grotesk 24/300, 1–3 in Medaillenfarben `#FFC83D`, `#C9CDD2`,
    `#D9883F`, sonst gedimmt.
  - Wertung `LbScore`: Zahl 28/300 (Führender orange), darunter die Einheit
    („Punkte“ / „Siege“) und ggf. der blaue `PauseBonusChip`.
  - Die Wertung ist ein **Knopf** (greift per negativem Rand bis an die
    Zeilenkante), mit kleinem Stift vor der Einheit, aria „Punkte von {Name}
    anpassen“ → `PointsEditModal`. Angepasste Werte zeigen „angepasst“ statt
    der Einheit.
- Gerechnet wird **nur aus den Runden vor der laufenden**.
- Team-Formate: eine Zeile je Team (`teamRows`), Name des Teams bzw.
  „Anna & Ben“, die Spieler klein davor. Eine Korrektur gilt für beide.
- King of the Court (`winMode 'position'`): statt einer Zahl der Court des
  letzten Matches + „King Court · Sieg/Niederlage“ bzw. „noch kein Match“
  (`lbShow`). Keine Korrektur möglich, kein Pausen-Chip.
- Sortierung immer mit `lbCompare(winMode)` (siehe 03).

### 5.8 `PointsEditModal`
**Quelle:** `src/App.jsx:13254`.

- Mittiger Dialog. Text „{Siege|Punkte} manuell setzen. Korrigiert den
  Gesamtwert; folgende Matches zählen normal weiter.“
- Zahlenfeld mit −/+.
- „Abbrechen“ / „Speichern“.
- **W:** über `withPoints` ein Korrekturwert je Spieler (`adjPts` bzw.
  `adjWins`, siehe 02), keine Änderung an Ergebnissen.
- Gleiche Funktion im Endstand.

### 5.9 MatchBar mit Werkzeug-Fach
**Quelle:** `MatchBar` `src/App.jsx:2925`, Aufruf am Ende von `TournamentPlay`.

Die Leiste steht unten auf der Höhe der Tab-Leiste (`NAV_H` 62), Innenrand 24.

**Links:** Home (48 px Glaskreis mit Liquid-Glass-Rand). Blendet aus
(Deckkraft 0), solange Fach oder Platzkarte offen sind.

**Mitte** (`center`, absolut zentriert):
- **„Platzkarte“**: Pille 48 hoch, Karten-Glyph + Wort (14/700), nur ab 2 Courts.
  Aktiv (Karte offen) weiß mit schwarzem Glyph. Ist rechts der
  „Nächste Runde“-Pfeil sichtbar, schrumpft sie auf den Glyph (`compact`).
- **Pause-Knopf**: runder Glasknopf mit blauem Pause-Glyph und blauer Zahl
  als Plakette (18 px, 11 px Schrift) = wie viele aussetzen. Fehlt ohne Pause.

**Rechts:**
- **Werkzeug-Schalter** (aria „Turnier-Tools“ / „Turnier-Tools schließen“),
  Glyph vier Kacheln, dreht sich offen um 45°. Solange zu und Live läuft,
  trägt er den roten Live-Punkt.
- **Fach** = eine Kapsel, die geschlossen genau der 48er-Kreis des Schalters
  ist und offen nach links bis über vier Werkzeuge wächst:
  - Breite offen: `48 + 8 + n·48 + (n−1)·8 + 6` = 278 px bei vier Werkzeugen.
  - Aufgehen `width .44s cubic-bezier(.22,1.08,.36,1)` (Hauch Überschwingen),
    Zugehen `.28s cubic-bezier(.4,0,.2,1)`.
  - Die Kapsel liegt absolut, rechts verankert, ein 48-px-Platzhalter hält
    den Platz. `overflow: hidden`.
  - Werkzeuge sind Glyphen ohne eigenes Glas. Sie kommen unter dem Schalter
    hervor: von `translateX(14px) scale(.6)` Deckkraft 0 zu `0 / 1`,
    `opacity .24s`, `transform .34s`, gestaffelt 38 ms je Position, in beide
    Richtungen von innen nach außen.
  - Werkzeuge (von rechts nach links): „Turnier bearbeiten“ (Stift),
    „Platz-Ansagen“ (Lautsprecher), „Live teilen“ (Sender, orange solange
    gespiegelt wird), „Turnier beenden“ (■ rot).
  - Fährt nach 4,5 s von allein ein; jeder Griff hinein schließt es.
- **„Nächste Runde“-Pfeil** (orange Kreis): nur wenn die Runde fertig ist
  **und** der breite Knopf am Listenende nicht im Bild ist. Ausblenden über
  Breite 0, `marginLeft −10`, `scale .55` (die Reihe springt nicht).

**Druck** auf jeden Knopf: Deckkraft .7, Skalierung .965 in 90 ms, zurück mit
weicher Feder 420 ms.

**Turnier bearbeiten** aus dem Fach: erst fährt das Fach ein (240 ms), dann
wechselt der Screen (`goEdit`).

### 5.10 Nächste Runde
`requestNextRound()`:
1. Hat die Runde Pausierende und gibt es einen Ausgleich zu zeigen, öffnet
   sich **`RoundEndModal`** (`src/App.jsx:13656`):
   - Titel „Runde {n} abschließen“.
   - Satz je `pauseMode`:
     - `none`: „Diese Runde hat pausierte Spieler — laut Turnier-Regel ohne
       Ausgleich.“
     - `fixed`: „Fester Pausen-Wert dieses Turniers — wird dem Gesamtscore
       gutgeschrieben.“
     - `mean`: „Pausen-Ausgleich dieser Runde — wird dem Gesamtscore
       gutgeschrieben.“
   - `fixed`: blaue Box „+{n} Punkt(e)“ / „Fester Wert je Pause — geht an
     {Namen}.“ bzw. bei 0 „Der feste Wert steht auf 0 — {Namen} geht/gehen
     ohne Gutschrift aus dieser Runde.“
   - `mean` + Punkte: Box mit dem Bonus und „So setzt er sich zusammen“
     (Punkte × Anzahl je Court).
   - `mean` + Siege: „+1 Sieg pro Pause“ für die Spieler der unteren
     Tabellenhälfte.
   - `none`: nur die Namen.
   - Knöpfe „Zurück“ (gelb) / „Bestätigen & weiter“ (orange).
2. `nextRound()`: nimmt `nextPreview`, wenn sie zu dieser Runde gehört,
   sonst generiert neu. Liefert die Generierung nichts (z. B. K.-o.-Finale
   gespielt), wird das Turnier beendet.
3. Neue Runde: `current + 1`, Timer auf volle Zeit, angehalten.

### 5.11 Platzkarte-Overlay (`mapOpen`)
- Legt sich über den ganzen Turnier-Screen (zIndex 4, eigenes Foto), die
  MatchBar bleibt darüber.
- Oben Ressort „Platzkarte“ bzw. im Bearbeiten „Anordnung“, rechts der Stift
  30 px (aria „Anordnung anpassen“ / „Anordnung fertig“, gefüllt im
  Bearbeiten) und ✕.
- Titel „Die Anlage.“ (`HEAD_SERIF` 36, Punkt orange).
- Satz: „Tippe einen Platz — du springst zu seinem Match.“ bzw. im Bearbeiten
  „Platz antippen, dann das Feld, wohin er soll.“
- `CourtMap` mit großen Plätzen (`glyphH 64`), je Platz Name und Zustand
  „frei“ / „läuft“ / „fertig“ (kein Spielstand). Hervorgehoben: der Court im
  Karussell (`carIdx`).
- Darunter die Pause-Leiste (`pauseStrip`) und eine Zählung
  „{a} laufen · {b} fertig · {c} Pause“.
- Tipp auf einen Platz: Overlay schließt, Karussell rollt dorthin.
- **W** im Bearbeiten: `courtLayout`.

### 5.12 Pause-Dialog (`pauseOpen`)
- Mittiger Dialog, Overlay zIndex 50 mit Blur, Karte `maxWidth 360`,
  Radius 26, zweilagiger Grund.
- Ressort „Pause“ (blau) und „Runde {n}“.
- Titel „Setzt aus.“ bzw. „Setzen aus.“ (Antiqua).
- Je Spieler Kugel und Name.
- In Blau, was die Pause bringt:
  - `none`: „Für dieses Turnier ist kein Ausgleich eingestellt — eine Pause
    ist eine Runde ohne Punkte.“
  - `fixed`: „Je Pause gibt es {n} Punkte gutgeschrieben.“
  - `mean` + Punkte: „Wer pausiert, bekommt den aufgerundeten Mittelwert aller
    Punkte dieser Runde gutgeschrieben.“
  - `mean` + Siege: „Wer pausiert und in der unteren Tabellenhälfte steht,
    bekommt +1 Sieg gutgeschrieben.“
- Knopf „Alles klar“ (Pille); Tipp daneben schließt ebenfalls.

### 5.13 Live-Spiegelung (Host-Seite)
- „Live teilen“ ruft `openLiveShare`: erzeugt eine Mirror-Session
  (`mode:'mirror'`, `allowLateJoin:true`) und öffnet das `LiveShareSheet`.
  Fehler: „Live-Session konnte nicht erstellt werden — Internetverbindung
  prüfen.“
- Danach wird bei jeder Änderung des Turniers mit 500 ms Verzögerung
  veröffentlicht (`pubTourney`: ohne Teamfotos, nur Namen). Die Uhr geht jede
  Sekunde raus.
- `endTournament` veröffentlicht **sofort** den Endstand, bevor der Screen
  wechselt.
- `endLiveShare` beendet die Session (`status:'ended'`).

### SwiftUI für das laufende Turnier
```swift
struct TournamentPlayView: View {
  @Bindable var t: TourneyStore
  @State var tab: Tab = .round; @State var carIdx: Int? = 0
  var body: some View {
    ZStack {
      PhotoBackdrop(dim: 0.32)
      ScrollView {
        PlayHeader(t)
        TimerRow(t, nextOpen: $nextOpen)
        if nextOpen { NextDrawer(preview: t.nextPreview) }
        if tab == .round {
          ScrollView(.horizontal) {
            LazyHStack(spacing: 10) { ForEach(courts) { CourtCard($0).containerRelativeFrame(.horizontal) { w, _ in w - 22 } } }
              .scrollTargetLayout()
          }.scrollTargetBehavior(.viewAligned).scrollPosition(id: $carIdx)
          CourtDots(...)
          if roundDone { NextRoundButton().onScrollVisibilityChange(threshold: 0.9) { bigVisible = $0 } }
        } else { LeaderboardCard(...) }
      }
      if mapOpen { CourtMapOverlay(...) }
    }
    .overlay(alignment: .bottom) { MatchBar(home:..., center:[map, pause], tools: toolsDrawer, next: arrow) }
    .sheet(item: $lineupCourt) { LineupEditSheet(...) }
    .sheet(isPresented: $historyOpen) { RoundHistorySheet(...) }
  }
}
```
- Regler: kein `Slider` von der Stange, sondern ein eigener `PtsSlider`
  (`DragGesture` + Striche im `Canvas`), weil Daumen-Ring, Striche und gedimmter
  `null`-Zustand gebraucht werden. Barrierefreiheit über
  `.accessibilityAdjustableAction`.
- Werkzeug-Fach: eine Kapsel mit animierter `frame(width:)`; die Werkzeuge mit
  `.transition` und einer Verzögerung je Index.
- `onScrollVisibilityChange` (iOS 18) bzw. ein `GeometryReader` mit
  `ScrollView`-Koordinaten für den Pfeil.
- Uhr: Endzeitpunkt speichern statt herunterzählen (`Date` + Restsekunden),
  sonst läuft die Uhr im Hintergrund nicht weiter. Ablauf-Ton per lokaler
  Notification planen, falls die App im Hintergrund ist.

---

## 6. Sheets aus dem laufenden Turnier

### 6.1 `RoundHistorySheet`
**Quelle:** `src/App.jsx:14306`.

- Bottom-Sheet, Titel „Runden-Historie“, Untertitel „Jede Runde mit
  Paarungen, Ergebnissen und Pausen-Ausgleich.“
- Je Runde ein Block: „Runde n“, bei der laufenden die Plakette „laufend“;
  je Court „A & B  s1 : s2  C & D“ (offen „– : –“); darunter „Pause:“ mit
  Namen und ggf. dem Bonus.
- Nur lesen.

### 6.2 `SoundCueSheet`, Platz-Ansagen
**Quelle:** `src/App.jsx:14401`, Töne `CUES` in `src/audio.js`.

- Titel „Platz-Ansagen“, Text „Tippen und über den Platz schallen lassen.“
- Je Ansage eine große Kachel (drei Ansagen, siehe 04). Tippen spielt sie
  (`playCue(id)`).
- „Schließen“.
- iOS: `AVAudioEngine` bzw. vorgerenderte Dateien; Audio-Session `.playback`,
  damit der Stummschalter sie nicht schluckt.

### 6.3 `LiveShareSheet`
**Quelle:** `src/App.jsx:14481`.

- Bottom-Sheet (Overlay `rgba(0,0,0,.7)`, `fadeIn .15s`), Kopf mit rotem
  Live-Punkt (`court-live-dot`, pulsiert) und Titel „Live teilen“.
- Segment mit zwei Reitern **„Handys“** / **„Bildschirm“** (Pillen, aktiv
  weiß mit schwarzer Schrift, 13,5/700, `buzz(5)`).
- Während die Session entsteht: „Live-Session wird erstellt …“.
- Fehler als rote Box (Text aus 5.13).

**Reiter „Handys“:**
- Karte mit QR-Code (190 px, weißer Grund, Inhalt
  `<origin><base>?join=<PIN>`), darunter „PIN“ (`HEAD_SERIF` 21) und die PIN
  in Orange 30/900, Laufweite 6, Großbuchstaben.
- Hinweisbox: „**So geht's für Spieler:** QR scannen (oder PIN unter „Turnier
  beitreten" eingeben) und sich in der Teilnehmerliste antippen — dann zeigt
  die Ansicht ihr Match.“

**Reiter „Bildschirm“:**
- Ressort „Anzeige“, Titel „Link für den Bildschirm“ (Antiqua 21).
- Feld mit der URL `<origin><base>?display=<PIN>` (13 px, auswählbar).
- Knöpfe „Link kopieren“ (orange; nach dem Kopieren „✓ Kopiert“) und
  „Öffnen ›“ (Kontur).
- Hinweis: „Auf dem Laptop am Beamer oder im Browser des Fernsehers öffnen,
  mit **F** ins Vollbild. Die Anzeige folgt dem Turnier auf diesem Handy von
  selbst — es muss dafür nur offen bleiben.“

**Unten:** Knopf „Live-Modus beenden“ (rote Kontur, roter Punkt) →
Rückfrage (`ResetModal`):
- Titel „Live-Modus beenden“
- Text „Das Turnier läuft auf diesem Gerät normal weiter — nur die
  Live-Ansicht der Spieler endet. Der PIN wird ungültig; zum erneuten Teilen
  wird ein neuer erzeugt.“
- Frage „Übertragung jetzt beenden?“

**iOS:** QR selbst erzeugen (`CIFilter.qrCodeGenerator`), nicht über
api.qrserver.com. Kopieren über `UIPasteboard`, Teilen zusätzlich per
`ShareLink`. Für den Bildschirm auf iOS zusätzlich eine zweite Szene für
AirPlay/externen Bildschirm anbieten (Abschnitt 13).

### 6.4 `EndReviewSheet`, Turnier beenden
**Quelle:** `src/App.jsx:14056`.

- Bottom-Sheet, Kopf „Schritt {n} von 2“, Titel „Ergebnisse prüfen“ bzw.
  „Endstand bestätigen“.
- **Beide Schritte liegen in derselben Rasterzelle** (der inaktive unsichtbar),
  damit das Sheet in beiden Schritten gleich hoch ist. Die Knopfreihe sitzt
  unten (`marginTop: auto`).

**Schritt 1:**
- „Nach dem Beenden lässt sich nichts mehr nachtragen.“
- Statuskarte:
  - alle bestätigt: „Alle Ergebnisse bestätigt“ / „Kein Court steht mehr offen.“
  - sonst: „{n} Ergebnis(se) offen“ / „Unbestätigte Courts zählen nicht in die
    Wertung.“ und eine Liste „R{runde}·C{court}“ (höchstens 6, dann „… und
    {n} weitere“).
- „{n} Match(es) aus {r} Runde(n)“ / „Das geht in die Wertung — inklusive
  Pausen-Ausgleich.“
- **Drei Kreise nebeneinander** (je 58 px, Wort darunter in Weiß):
  „Zurück“ (gelb, schwarzer Glyph ←), „Review“ (blau, weißer Glyph, öffnet
  die Runden-Historie), „Weiter“ (orange, schwarzer Glyph →).

**Schritt 2:**
- „So steht es, wenn du jetzt beendest.“
- Top 5 als `LbRow`, dann „… und {n} weitere im Endstand“.
- Warnzeile (rot), dass Beenden endgültig ist.
- **Dasselbe Drei-Spalten-Raster**: „Zurück“ (gelb) links an derselben
  Stelle, „Turnier beenden“ (rot, ■) in der Mitte, dritte Spalte leer.
- Beenden: `finished:true`, sofort veröffentlichen, `buzz`, dann
  `tournament-leaderboard`.

**SwiftUI:** `.sheet` mit fester Höhe aus dem größeren der beiden Schritte
(`ZStack { step1.opacity(s==1 ?1:0); step2.opacity(s==2 ?1:0) }`, beide im
Layout).

---

## 7. Der Endstand (`tournament-leaderboard`)

**Quelle:** `TournamentLeaderboard` `src/App.jsx:15707`, Konfetti
`ConfettiBurst` `src/App.jsx:13924`, PDF `src/tourneyPdf.js`.

### Zweck
Eine **Titelseite**: der Sieger als Schlagzeile, ein Spruch, drei Zahlen, die
ganze Tabelle zum Aufklappen, Rundenverlauf, Teilen als PDF.

### Layout
- Foto mit `dim .3`. Hat das Turnier ein Titelbild, liegt es oben hinter dem
  Namen, nach unten **per Maske** ausgeblendet (nicht per Verlauf in eine
  Farbe).
- Oben Schriftzug und ein Pokal 36 px.
- **Konfetti** einmal beim Öffnen: 140 Stücke aus der Mitte (y = 38 %),
  Schwerkraft, Luftwiderstand, Drall, jedes kippt um die eigene Achse
  (`scaleX` über Kosinus). Start versetzt bis 520 ms, Dauer 4600 ms, in den
  letzten 900 ms ausblenden. Hängt am Body (nicht abgeschnitten). Bei
  reduzierter Bewegung kein Konfetti.
- Ressort **„Sieger“** (44 px Abstand oben).
- **Siegername** in `HEAD_SERIF`, Größe nach Länge: 88 px bis 6 Zeichen,
  sonst 68 / 52 / 42, mit orangem Punkt. Team-Formate: Teamname bzw.
  „Anna & Ben“, davor `TeamBadge` 52 px. King of the Court: das Paar
  (`winnerName`).
- **Spruch** (`winLine(id, name)`, kursiv, `T.t2`): aus `WIN_LINES`, gewählt
  aus der Turnier-id, also immer derselbe für dasselbe Turnier (auch im PDF).
- **Drei Glaskacheln** nebeneinander: „Punkte“, „Siege“, „Matches“ des
  Siegers, Zahl Grotesk 34/300; die Zahl der gewählten Wertung orange.
- **„Ganze Tabelle“**: Zeile mit den Kugeln der Plätze 2–4 als Vorschau,
  klappt die vollständige Tabelle auf (`LbRow`, Wertung als Knopf →
  `PointsEditModal`, auch nach dem Abschluss).
- **„Rundenverlauf“**: Zeile mit „{n} Runden“ → `RoundHistorySheet`.
- Knöpfe:
  - **„Teilen“** (Share-Glyph): erzeugt das PDF. Während: „PDF wird erstellt …“,
    Fehler „PDF konnte nicht erstellt werden.“
  - **„Neues Turnier“** → `tournament-setup` (frisch, Assistent geht auf).
  - **„Turnier bearbeiten“** → `finished:false`, letzte Runde,
    `tournament-play`.
- Der ganze Screen scrollt als eine Seite.

### Daten
- R: `players`, `rounds`, `winMode`, `pauseMode`, `pausePts`, `teams`, `cover`,
  `name`, `id`.
- W: Korrekturen (`withPoints`), `finished`.

### SwiftUI
```swift
ScrollView { WinnerHero(...); StatTiles(...); DisclosureGroup("Ganze Tabelle") { Leaderboard(...) }; ... }
  .overlay { if !reduceMotion { ConfettiView().allowsHitTesting(false).ignoresSafeArea() } }
```
PDF mit `UIGraphicsPDFRenderer` nachbauen (Aufbau in 04), teilen per
`ShareLink(item: pdfURL)`.

---

## 8. Turnier beitreten (`remote`, `JoinTournament`)

**Quelle:** `JoinTournament` `src/App.jsx:12595`, `RosterNamePicker`
`src/App.jsx:12210`, `QRScannerModal` `src/App.jsx:11738`,
`extractPinFromScan` `src/App.jsx:11815`.

### Zweck
Ein Spieler tritt einem geteilten Turnier bei (Live-Spiegelung des Hosts oder
Online-Lobby), sieht sein Match und trägt Ergebnisse ein.

### Einstieg
- Hub „Turnier beitreten“.
- Deep Link `?join=<PIN>` (bzw. QR des Hosts): PIN vorbelegt.
- Ein gespeicherter Beitritt (`restored = {pin, participantId, name}`)
  springt direkt in den Warte- bzw. Spielzustand.

### Zustände (`status`)
`input` → `lookup` → `pick` | `name` → `joining` → `waiting` → `approved` →
`playing`; dazu `ended` und `rejected`.

### Layout
Foto `dim .25`. `ScreenHeader`: Ressort „Turnier“, Titel „Turnier
beitreten“, Glyph `JoinIcon` 36; in `input`/`lookup` der Standfirst „Scan den
QR-Code des Hosts oder tippe den PIN ein — deinen Namen wählst du danach aus
der Liste.“

**`input` / `lookup`** (eine Glaskarte, Radius 22):
1. Weiße Pille **„QR-Code scannen“** (schwarze Schrift 16/800, QR-Glyph 20 px)
   → `QRScannerModal`.
2. Trenner mit „oder per PIN“ (kursiv 13).
3. PIN-Feld: zentriert, 22/700, Laufweite 6, max. 8 Zeichen, Kleinbuchstaben,
   Platzhalter „z.B. j3k7p2“, ohne Autokorrektur.
4. Fehler rot 12 px.
5. Konturpille **„Als Bildschirm-Anzeige öffnen“** (Monitor-Glyph): prüft die
   PIN und wechselt auf `?display=<PIN>`.

MatchBar rechts: orange „PIN“ (aria „Weiter zur Namensauswahl“), während der
Suche „…“ (aria „Suche Turnier …“).

**Fehler beim PIN (wörtlich):**
- „Bitte PIN eingeben.“ (leer oder kürzer als 4)
- „Turnier nicht gefunden — PIN prüfen.“
- „Dieses Turnier läuft bereits oder ist beendet.“ (Status nicht `lobby` und
  kein `allowLateJoin`)

**`pick`** (`RosterNamePicker`, wenn die Session schon eine Spielerliste hat,
also bei jeder Live-Spiegelung):
- Glaskarte: Ressort „Wer bist du“, Titel „Namen wählen“ (Antiqua 24),
  kursiv „Such dich in der Teilnehmerliste — dann findet die App dein Match
  von allein.“
- Ab 9 Namen ein Suchfeld „Name suchen“.
- Zweierraster, je Name ein Knopf: Kugel 30 mit Nummer, Name 13,5/700. Der
  Name aus dem eigenen Profil ist vorgemerkt (oranger Grund und Rand).
  Bereits vergebene Namen gedimmt (.42), gesperrt, „schon vergeben“.
  Tippen `buzz(6)` und Beitritt **mit genau diesem Namen**.
- Keine Treffer: „Kein Name passt zu „{q}“.“
- Darunter Glasknopf „Mein Name steht nicht dabei“ (→ `name`) und Textknopf
  „Anderen PIN eingeben“ (→ `input`).

**`name`** (Freitext):
- Ressort „Wer bist du“, Titel „Namen eingeben“.
- Kursiv: mit Liste „Schreib ihn genau so, wie der Host dich in der Liste
  führt — sonst findet die App dein Match nicht.“; ohne Liste „Das Turnier
  ist noch nicht gestartet, es gibt also noch keine Liste. Dein Name landet
  direkt in der Lobby.“
- Feld „Wie du im Turnier heißt“, vorbelegt mit dem Profilnamen, Enter tritt bei.
- Mit Liste: „Zurück zur Teilnehmerliste“.
- MatchBar rechts: „Join“ (aria „Turnier beitreten“).
- Fehler: „Bitte Namen eingeben.“, Server-Fehler wörtlich bzw.
  „Beitritt fehlgeschlagen.“ Bei Fehler zurück in den Zustand, aus dem der
  Name kam (nicht zur PIN).

**`joining`**: `LoadBar`-Netz, „Verbinde …“.

**`waiting`**: Netz, „Warte auf den Host…“, „Du bist als **{Name}**
beigetreten. Sobald der Host dich freigegeben hat, geht's los.“

**`approved`**: grüner Haken-Kreis 64 px, „Freigegeben!“, „Warte noch kurz,
bis der Host das Turnier startet — {n} Spieler bereit.“

**`playing`**: `TournamentParticipantView` (Abschnitt 9).

**`ended`**: Pokal 40, „Live-Übertragung beendet“, „Der Host überträgt dieses
Turnier nicht mehr live. Den Endstand erfährst du vor Ort bei der
Turnierleitung.“

**`rejected`** (der eigene Eintrag fehlt in der Session): rotes ✕ 42 px,
„Vom Host entfernt“, „Frag den Host kurz, oder versuche es mit einem anderen
PIN.“, Knopf „Erneut versuchen“ (löscht den gespeicherten Beitritt).

**„Turnier verlassen“** (rote Kontur) in `waiting`, `approved`, `playing`,
`ended` → Rückfrage:
- Titel „Turnier verlassen“
- Text „Du wirst aus der Teilnehmerliste entfernt; offene Score-Anfragen von
  dir werden verworfen. Mit dem PIN kannst du jederzeit wieder beitreten.“
- Frage „Turnier jetzt verlassen?“, Knopf „Verlassen“.

### Realtime
Ab `waiting` ein Abo auf die Session. Bei jedem Stand: eigener Eintrag fehlt →
`rejected`; `status 'ended'` → `ended`; `'playing'` → `playing`; sonst
`approved` bzw. `waiting` je nach Freigabe.

### `QRScannerModal`
- Schwarzes Vollbild, zIndex 1000. Kopf „QR-Code scannen“ + × 36 px.
- Kamera hinten, Scan-Rahmen markiert.
- Unten „Halte den QR-Code des Hosts in den Rahmen.“
- Fehler-Karte „Kamera nicht verfügbar“ + Meldung (Standard „Kamera konnte
  nicht gestartet werden.“).
- Ergebnis: URL mit `?join=` oder rohe PIN (`extractPinFromScan`, normalisiert
  mit `normPin`), Scanner schließt, PIN steht im Feld.
- iOS: `DataScannerViewController` (VisionKit) oder `AVCaptureMetadataOutput`;
  `NSCameraUsageDescription` nötig. Zusätzlich Universal Link für
  `?join=` registrieren.

### Gespeichert
`onJoin({pin, participantId, name})` hält den Beitritt im App-State und in
localStorage (Schlüssel siehe 02), damit er nach einem Neustart weiterläuft.

### SwiftUI
```swift
enum JoinState { case input, lookup, pick([RosterPlayer]), name, joining, waiting, approved, playing, ended, rejected }
```
Ein `switch` im Body, jede Phase eine View. Realtime-Abo per `task(id: pin)`.

---

## 9. Teilnehmeransicht (`TournamentParticipantView`)

**Quelle:** `src/App.jsx:11369`, `MatchPager` `src/App.jsx:12502`,
`MatchSlotGrid` `src/App.jsx:12352`, `PadelCourtBlue` `src/App.jsx:12289`,
`MatchRoles` `src/App.jsx:12473`, `ParticipantScoreSheet` `src/App.jsx:11298`.

### Zuordnung „bin ich das?“
Ein Spieler gehört zum Teilnehmer, wenn `player.sessionParticipantId ==
participantId` oder, sonst, wenn der Name ohne Groß/Klein gleich ist.
Deshalb tritt man über die Liste mit dem exakten Namen bei.

### Layout (laufend)
1. **Ready-Check-Banner** (wenn der Host einen für diese Runde gestartet hat):
   - noch nicht bestätigt: oranger Kasten „Bereit?“ / „Host wartet auf deine
     Bereitschaft für Runde {n}.“ + Knopf „Bereit ✓“.
   - bestätigt: grüne Zeile „✓ Du bist bereit — warte auf andere Spieler“.
2. **Rundenkopf** (Glas): Formatname (`HEAD_SERIF` 21), „Runde {n} / {gesamt}“
   (Antiqua 24), rechts die Restzeit (orange 20/800, rot wenn abgelaufen).
3. **MatchPager** in einer Glaskarte (orange Kontur, wenn man spielt), auch
   für Pausierende:
   - Zwei Seiten zum Wischen (Snap), Seitenpunkte darunter (aktiv 20 px,
     orange bzw. blau; antippbar, `width .2s`).
   - **Jetzt**: Ressort „Jetzt“ (orange), rechts „{Court} · Runde {n}“;
     `MatchSlotGrid` (Avatar 52, eigene Kugel mit orangem Ring, Name orange,
     „Du“ darunter). Pausiert: „Du pausierst diese Runde.“
   - **Danach**: Ressort „Danach“ (blau), rechts „{Court} · Runde {n+1}“.
     Mit Vorschau: `PadelCourtBlue` (Aufsicht 20 × 10 m, blauer Verlauf,
     Aufschlaglinien, Netz senkrecht, je Spieler ein Kreis 17 px mit Initialen,
     der eigene orange) und `MatchRoles` („Mit“ / „Gegen“, Spalte 74 px).
     Ohne Vorschau: Glyph, „Steht noch nicht fest“ bzw. „Du pausierst nächste
     Runde“ und der Grund:
     - „Die nächste Runde wird ausgelost, sobald diese hier abgerechnet ist.“
     - „In diesem Format richten sich die Paarungen nach der Tabelle — sie
       stehen erst am Rundenende fest.“
     - „Die Auslosung setzt dich diesmal aus — wer am wenigsten pausiert hat,
       kommt zuerst wieder dran.“
4. **Ergebnis** (nur wer spielt):
   - Knopf „▶ Score-Modus öffnen“ (orange) → `ParticipantScoreSheet`.
   - Vom Host bestätigt: grüne Box „Vom Host bestätigt“ + „s1 : s2“.
   - Eingereicht, offen: gestrichelte Box „Wartet auf Host“ + Stand +
     Textknopf „Korrigieren“.
   - Direkt eintragen: Überschrift „Oder direkt eintragen“ bzw. „Neuer
     Vorschlag“, zwei Zahlenfelder, Knopf „Ergebnis einreichen“ bzw. „Neu
     einreichen“. Fehler „Bitte zwei gültige Zahlen eingeben.“ bzw.
     „Senden fehlgeschlagen.“
5. **„Weitere Courts“**: je Court „A & B“ / „vs C & D“, rechts der Stand
   (grün) oder „–“.
6. **„Pausiert diese Runde“**: Pause-Glyph, Namen kommagetrennt.

### `ParticipantScoreSheet` (Score-Modus)
- Vollbild (zIndex 400). Kopf „Score-Modus, Runde {n}“ (orange) + ×.
- Zwei große Flächen nebeneinander, getrennt durch „:“. Die ganze Fläche ist
  **+1** (max. 99), darin ein Knopf „−“ 40 px. Eigenes Team mit orangem Grund,
  „Du“ oben. Zahl 72/900. „Tippen = +1“.
- Unten „Ergebnis einreichen ({a}:{b})“ (orange). Fehler „Senden
  fehlgeschlagen.“

### Endstand für Teilnehmer
Wenn `finished`: Karte „Turnier beendet“, Medaille, Siegername,
„King Court gewonnen“ / „{n} Siege“ / „{n} Punkte“, ggf. „Du bist auf Platz
#{n} gelandet.“, darunter die ganze Tabelle (eigene Zeile hervorgehoben,
„ (Du)“).

### Schreibt
`submitScore(pin, {roundIndex, courtId, scoreA, scoreB, submittedBy,
submitterName})`, `confirmReady(pin, participantId)`. Liest die Session
(`tournamentState`, `participants`, `scoreSubmissions`, `readyCheck`).

### SwiftUI
`TabView(selection:)` mit `.tabViewStyle(.page(indexDisplayMode: .never))`
und eigenen Seitenpunkten für den Pager; `PadelCourtBlue` als `Canvas`.

---

## 10. Online-Lobby (`online-lobby`)

**Quelle:** `OnlineTournamentLobby` `src/App.jsx:11020`.

### Zweck
Host-Seite eines Online-Turniers vor dem Start: PIN zeigen, Teilnehmer
freigeben oder entfernen, starten.

### Layout
- Laden: nur das Netz (`BallSpinner`) auf dem Foto.
- `ScreenHeader` „Online-Lobby“, Ressort „Turnier“, Pokal-Glyph.
- **PIN-Karte**: „Beitritts-PIN“ (`HEAD_SERIF` 21), PIN orange 34/900,
  Laufweite 6; Knöpfe „PIN kopieren“ / „Link kopieren“ (nach dem Kopieren
  1,6 s „Kopiert ✓“ mit orangem Rand, `buzz(10)`); QR 220 px auf Weiß; Satz
  „Andere Spieler scannen den QR oder geben den PIN unter **„Turnier
  beitreten"** ein.“
- **Teilnehmer-Karte**: „Teilnehmer“ + „{a} bestätigt, {w} wartend“; leer
  „Warte auf erste Teilnehmer…“. Je Teilnehmer:
  - Punkt 10 px (grün bestätigt, grau wartend), Name 16/600, ggf. Plakette
    „HOST“, darunter „Wartet auf Freigabe“.
  - Wartend: ✓ 34 px grün („Annehmen“), ✕ 28 px rot („Ablehnen“).
  - Bestätigt: × 26 px („Entfernen“).
  - Hinweise: „Mindestens 4 bestätigte Teilnehmer für den Start nötig.“ bzw.
    „{n} Spieler rotieren pro Runde durch den Pausen-Pool“.
- Fehlerbox rot.
- MatchBar rechts: ✕ rot 46 px („Turnier abbrechen“) und „Start“ 56 px
  (grün, wenn startbar; „…“ während des Starts).

### Logik
- `canStart`: ≥ 4 bestätigte, bei Team-Formaten gerade Zahl.
- Start: baut die Spielerliste (mit `sessionParticipantId`), Runde 1, setzt die
  Session auf `status:'playing'` mit `tournamentState` und ruft `onStart` →
  `tournament-play` mit `onlinePin`, `isHost:true`. Fehler „Zu wenige Teams
  für dieses Format.“ bzw. „Start fehlgeschlagen.“
- Online-Turniere kennen kein Mixed, kein Zeitfenster, keine Namensliste beim
  Host.

---

## 11. Bildschirm-Anzeige (`TournamentDisplay`, `?display=PIN`)

**Quelle:** `src/App.jsx:11856`–`12200`.

### Zweck
Nur lesen, für einen großen Bildschirm an der Anlage: Courts, nächste Runde,
Pausen, Tabelle, Restzeit, QR zum Beitreten. Ohne Konto und ohne Splash.

### Maßsystem
Alle Maße in Einheiten eines 1920 × 1080-Bilds: `u(n) = n · k`,
`k = min(w/1920, h/1080)`; hochkant (`h > 1,05·w`) `k = w/1080`. Jeder
Bildschirm zeigt dasselbe Bild.

### Zustände
| Zustand | Anzeige |
|---|---|
| lädt | `LoadBar` 300u „Turnier wird geladen“ |
| keine Session | Schriftzug, Ressort „Anzeige“, „Kein Turnier gefunden.“, „Unter dem Code {PIN} läuft nichts. Den Link gibt es im laufenden Turnier: Werkzeuge, Live teilen, Bildschirm.“ |
| Session ohne Runden | „{Name}“, „Gleich geht’s los.“, „Sobald das Turnier startet, stehen hier die Courts.“ |
| laufend | siehe unten |
| beendet | Titelseite |
| Netz weg (nach erstem Stand) | letzter Stand bleibt, unten links Pille mit gelbem Punkt „Verbindung wird gesucht …“ |

### Laufend (quer)
Foto `dim .58`. Links (flex) Kopf, Courts, Pausen; rechts (500u) Tabelle und
QR. Ränder 44u/56u/48u, Lücke 36u.

- **Kopf**: Schriftzug 30u; roter pulsierender Punkt + „Live“ (orange) bzw.
  „Beendet“, „·“, Formatname (Centauri 15u); Turniername `HEAD_SERIF` 68u
  mit orangem Punkt. Rechts „Runde“ + Zahl 88u/300. Daneben die Uhr in
  einer Glaskarte (laufend schwarz): Ressort „Restzeit“ (orange) / „Pausiert“
  / „Zeit um“ (rot), Zahl 88u.
- **Zeile darüber**: „Jetzt“ (orange) bzw. „Danach“ (blau) +
  „Runde {n} · wer spielt wo“ bzw. „Runde {n+1} · so geht es weiter“. Rechts,
  nur mit Vorschau, zwei Pillen „Jetzt“ / „Danach“; die aktive weiß mit einem
  Fortschrittsstrich unten (3u, linear über die Standzeit).
- **Wechsel Jetzt/Danach**: 14 s Jetzt, 7 s Danach (`DSP_NOW_MS`,
  `DSP_NEXT_MS`), nur wenn es eine Vorschau gibt. Jeder Wechsel blendet ein.
- **Court-Raster**: Spalten bis 3 nebeneinander, 4 als 2 × 2, bis 9 in drei
  Spalten, darüber vier. Schriftfaktor `dens` nach Zeilenzahl
  (1,15 / 0,9 / 0,7 / 0,56; bei ≥ 3 Spalten × 0,92).
- **Court-Karte** = kleine Anzeigetafel: Kopf Court-Name (Antiqua 34u),
  ggf. „1v1“, rechts „Läuft“ (Kontur) bzw. „Fertig“ (orange, schwarz);
  dann Team A (Namen untereinander, 42u·dens) mit Ergebnis rechts (84u·dens,
  nur wenn fertig), Trenner „gegen“ (kursiv), Team B. Sieger orange.
  Fertige Karten mit oranger Innenkontur. Danach-Karten ohne Status.
- **Pause**: Glas-Pille „Pause“ (blau) + Namen mit „  ·  “.
- **Tabelle**: „Tabelle“ (`HEAD_SERIF` 38u), Zeilen 66u (Platz 28u Medaillen,
  Name 25u, „S · N · P“ 15u, Wertung 36u). Passt sie nicht, blättert sie alle
  8 s („{a}–{b} von {n}“), gemessen per Höhe. Fußzeile „Punkte“ / „Siege“ /
  „Court-Position“ + „ · gewertet bis Runde {n}“. Gerechnet aus den Runden vor
  der laufenden.
- **QR-Karte** (nur live und quer): QR 132u, „Aufs Handy“ (orange), „Dein
  Match und Ergebnisse eintragen“ (Antiqua 26u), „QR scannen oder PIN {PIN}“.

Hochkant: Tabelle unter den Courts (760u hoch), kein QR.

### Endstand
Links Schriftzug, „Sieger“, Name (190u, ab 8 Zeichen 150u, ab 15 Zeichen
100u) mit Punkt, `winLine`, „Endstand“ + Turniername. Rechts die Tabelle bis
16 Plätze, ab 9 in zwei Spalten.

### Verhalten
- Daten: Realtime-Abo + Abfrage alle 20 s + bei Rückkehr in den Vordergrund +
  bei `online`.
- Uhr: Host schickt jede Sekunde; dazwischen zählt die Anzeige selbst,
  **höchstens 3 s** über den letzten Stand hinaus.
- Bildschirm bleibt an (Wake Lock). Mauszeiger und Vollbild-Knopf
  (38u, oben rechts) verschwinden nach 3 s ohne Bewegung; Taste F schaltet
  Vollbild.

### iOS
- iPad/Mac: eigener Root-View, `UIApplication.shared.isIdleTimerDisabled = true`.
- iPhone als Host: zweite `UIScene` für den externen Bildschirm
  (`UIWindowSceneSessionRoleExternalDisplayNonInteractive`), zeigt dieselbe View
  mit den lokalen Daten statt über das Netz.
- `GeometryReader` liefert `k`; alle Maße über eine Funktion `u(_:)`.

---

## 12. Turnier bearbeiten, der Ablauf

1. Im laufenden Turnier: Werkzeug-Fach → „Turnier bearbeiten“. Das Fach fährt
   ein (240 ms), dann `onEdit` → App setzt `editTourney` und wechselt auf
   `tournament-setup` mit `saved = tourney`, `isEdit = true`.
2. Der Konfigurator schiebt seine Kinder von rechts herein (`.push-in`).
   Der Assistent geht nicht auf. MatchBar: Home, ✕ (verwerfen), ✓
   (übernehmen).
3. ✓ → Scope-Dialog „Änderungen anwenden“ (2.6):
   - „Ab nächster Runde“: nur Einstellungen, laufende Runde bleibt.
   - „Aktuelle Runde (neu mischen)“: laufende Runde wird mit den neuen
     Einstellungen neu ausgelost; Ergebnisse dieser Runde gehen verloren.
4. `saveTourneyEdit(u, scope)` übernimmt Spieler, Format, Courts, Namen,
   Anordnung, Zeit, Wertung, `pauseMode`, `pausePts`, `cover` (auch `null`),
   Teams; eine vorhandene `nextPreview` wird verworfen. Zurück nach
   `tournament-play`.
5. ✕ → Rückfrage → zurück ohne Änderung.
6. Aus dem Endstand: „Turnier bearbeiten“ setzt `finished:false` und führt in
   die letzte Runde; „Beenden“ schließt erneut ab.

**Randfälle:** Wird die Spielerzahl kleiner, als die laufende Runde braucht,
ist nur „Aktuelle Runde (neu mischen)“ sinnvoll; die Web-App erzwingt das
nicht. Für iOS empfohlen: in diesem Fall „Ab nächster Runde“ sperren und den
Grund nennen.

---

## 13. Formatspezifika in der UI

Logik und Paarungsregeln: siehe 03. Hier nur, was sich in der UI ändert.

### 13.1 Feste Teams (Team-Americano, Team-Mexicano, K.-o.)
- Eingabe als `TeamRoster` statt Spielerliste (3.2). Zähler zählt Teams.
- Gespeichert bleibt die flache Spielerliste in Paaren (1+2, 3+4 …) plus
  `teams[k] = {name, photo}` je Paar-Position.
- Court-Karte: eine Reihe je Seite mit Teamfoto, Teamname und Spielern.
- Tabelle und Endstand: eine Zeile je Team; Korrektur gilt für beide.
- Live-Sessions bekommen nur Namen, keine Fotos.

### 13.2 Mixed
- Schalter bei Americano und King of the Court; Mixicano mit Segment
  Damen/Herren oder Gruppen A/B (3.1).
- `GroupBtn` neben jedem Namen, mindestens 2 je Seite, neue Spieler abwechselnd.
- Mixed Americano: keine Einzel-Courts.
- Online nicht verfügbar.

### 13.3 King of the Court
- Wertung nach Position (`winMode 'position'`), Wahl des King Courts in
  Schritt 6 bzw. in der Sieger-Modus-Karte.
- Kein Pausen-Block im Assistenten, keine Pausen-Boni, keine
  Punktkorrektur.
- Court-Karte auf Stufe 0 mit Plakette „King“. Jede Partie trägt `lvl`.
- Keine Vorschau „Danach“ (Paarung hängt an den Ergebnissen).
- Tabelle zeigt Court + Sieg/Niederlage statt einer Zahl.
- **Paarungsregel (bestätigt):** Auf jedem Court steigt das Siegerteam
  einen Court auf, das Verliererteam einen ab; am Rand bleibt, wer nicht
  weiter kann. Auf jedem Court werden die Partner gewechselt (je ein
  Bleibender mit einem Ankommenden). Genau das tut der aktuelle Generator,
  siehe 03.

### 13.4 K.-o.
- Statuszeile im Kopf mit der Phase (z. B. Viertelfinale, `round.koPhase`).
- Teams mit Freilos stehen unter den Courts: „Wartet (K.-o.): …“.
- Keine Vorschau. Endet automatisch, wenn keine Runde mehr generiert wird.

### 13.5 Einzel-Courts (1v1)
- Nur Americano und Mexicano, pro Court per `CourtFlip`.
- Court-Karte mit Pille „1V1“, eine Reihe statt zwei; Platzkarte
  „Name · 1v1“; Anzeige „1v1“.
- Aufstellung: „Spieler 1“ / „Spieler 2“.

---

## 14. Abnahme für den Turnierbereich (Kurzliste)

- Americano mit 8 Spielern, 2 Courts durchspielen: Ergebnisse über Regler,
  Bestätigen, Rundenwechsel über den Pfeil in der Leiste und über den breiten
  Knopf, Beenden über beide Schritte, Endstand mit Konfetti, PDF teilen.
- Danach-Fach zeigt exakt die Runde, die danach gespielt wird.
- Bearbeiten mit beiden Scopes.
- Live teilen: zweites Gerät tritt über die Liste bei, sieht Jetzt/Danach,
  reicht ein Ergebnis ein; Host bestätigt es.
- Bildschirm-Anzeige zeigt Jetzt/Danach im Wechsel und blättert die Tabelle.
- Team-Mexicano mit Teamnamen und Foto, King of the Court mit gewähltem King
  Court, Mixicano mit Gruppen A/B.
- Bei 390 pt Breite: Pille, Pause-Knopf, Werkzeuge und Pfeil passen ohne
  Überlappung; die Court-Karte samt Reglern und Knopf steht über der Leiste.
