# 08 · Inhalte und Bibel

Dieses Dokument beschreibt den Wissensbereich der App, die **Bibel**
(Regelwerk, Journey, Spielstile, Simulator, Taktik-Board, App-FAQ), und
alle redaktionellen Inhalte, die die App mitbringt: Kapiteltexte,
Spielstile, Quiz, Skill-Stufen, FAQ, Rechtstexte, Update-Newsletter,
Events, Profil-Hintergründe und Turnier-Titelbilder. Dazu kommen die
bewegten Grafiken (Szenen) mit Zeitplan und die 3D-Teile.

**So liest man es:**

- Die **Texte** liegen maschinenlesbar in [content/](content/), erzeugt
  von [tools/export-content.mjs](tools/export-content.mjs) (siehe 3.2).
  Für die iOS-App sind diese JSON-Dateien die Quelle. Abschnitt 3 zeigt
  dieselben Texte noch einmal lesbar, damit man sie im Review prüfen
  kann.
- Quellen stehen als `src/datei:zeile` (Stand des Commits dieser Doku).
- Farben und Schriften heißen hier wie im Web (`T.o` = Orange `#FF7A1A`,
  `T.blue`, `T.t1/t2/t3` = Weiß 100/64/40 %, `T.fontSerif` = Times
  kursiv fett, `T.fontDisplay` = Centauri, `T.fontSans` = Space Grotesk).
  Die genaue Zuordnung zu SwiftUI steht in
  [05-design-system.md](05-design-system.md). `GLASS` ist die klare
  Glasfläche (6 % Weiß, Haarlinie 22 % Weiß, weicher Schatten).
- Alle Texte bleiben Deutsch und werden **wörtlich** übernommen.

---

## 1. Navigation der Bibel

Die Bibel ist einer der vier Tabs in der Tab-Leiste (Home, Profil, Live,
Bibel; dazu der Suchkreis). Der Tab bleibt nach dem ersten Besuch stehen
(`KeepTab`, siehe 01). Alle Unterseiten sind eigene Screens im
`scr`-String von `App()` (kein Router).

| `scr` | Screen | Quelle | Zurück-Ziel |
|---|---|---|---|
| `ritmo-bibel` | `RitmoBibel` (Hub, Tab) | `src/App.jsx:20804`, eingebunden `:24134` | Tab-Leiste |
| `rules` | `RulesLanding` → `WissenLanding` | `src/App.jsx:118`, `:84` | Home (Leiste) |
| `rules-overview` | `Rules` → `WissenList` | `src/App.jsx:21472`, `:21487` | Bibel (Knopf rechts in der Leiste) |
| `rules-<id>` | `ChapterPager` mit `RULES_COMPS` | `src/App.jsx:23973–23981` | `rules-overview` |
| `journey` | `JourneyLanding` → `WissenLanding` | `src/App.jsx:128` | Home |
| `journey-overview` | `Journey` → `WissenList` | `src/App.jsx:21937` | Bibel |
| `journey-<id>` | `ChapterPager` mit `JOURNEY_COMPS` | `src/App.jsx:24005–24013` | `journey-overview` |
| `journey-spielstile` | `JourneySpielstileList` (Spektrum) | `src/App.jsx:21979` | `journey-overview` |
| `journey-spielstil-<id>` | `ChapterPager` mit `STYLE_COMPS`, `unit="Spielstil"` | `src/App.jsx:23997–24004` | `journey-spielstile` |
| `style-sim` | `StyleSim` (Simulator) | `src/App.jsx:22073`, `:23996` | `journey-spielstile` |
| `tactics` | `TacticsBoard` (**ausgeblendet**) | `src/App.jsx:20861`, `:24141` | `ritmo-bibel` |
| `app-faq` | `AppFAQ` | `src/App.jsx:5235`, `:24142` | `ritmo-bibel` |

**Merker „gelesen“.** `ritmo_rules_read` und `ritmo_journey_read`
(Bool, Vorgabe `false`, `src/App.jsx:23163–23164`, gespeichert
`:23592–23593`). Solange ein Teil nicht als gelesen markiert ist, führt
die Bibel-Karte zuerst auf die Landing-Seite. Die Weiche sitzt in
`nav()` (`src/App.jsx:23616`):

```js
if(s==='rules'&&rulesRead) return setScr('rules-overview');
if(s==='journey'&&journeyRead) return setScr('journey-overview');
```

Gesetzt wird der Merker über das Fragezeichen-Symbol (`QuestionToggle`,
`src/App.jsx:16578`) oben rechts auf Landing und Übersicht: auf der
Landing setzt es `true` und springt zur Übersicht, in der Übersicht
schaltet es um (Kreis gefüllt = gelesen). Ein 22-pt-Kreis, Kontur
orange 1,6, gefüllt orange mit „?“ in Hintergrundfarbe, sonst „?“
orange.

**SwiftUI-Vorschlag.** Ein `NavigationStack` im Bibel-Tab mit einem
`enum BibleRoute: Hashable { case rulesLanding, rulesOverview,
rulesChapter(String), journeyLanding, journeyOverview,
journeyChapter(String), styles, style(String), simulator, tactics, faq }`.
Die Merker als `@AppStorage("ritmo_rules_read")`. Kapitel-Routen öffnen
den Blätterer (2.4) mit Startindex; Blättern ändert den Index im
Blätterer, **nicht** den Stack (im Web springt nach dem Blättern `scr`
um, aber ohne neuen Verlauf — Zurück führt immer zur Übersicht).

---

## 2. Screens

Alle Bibel-Screens stehen auf dem Foto der Startseite (`PhotoBackdrop`,
gedimmt; Lesen dunkler: Kapitel `dim .38`). Seitenrand 22 pt. Oben der
`ScreenHeader` (Schriftzug, Ressort in Centauri orange, Titel in der
kursiven Antiqua, orange Haarlinie, kursiver Vorspann; siehe 07). Unten
die Knopfleiste `MatchBar` (Home links, rechts kontextabhängige runde
Glasknöpfe) bzw. auf dem Hub die Tab-Leiste.

### 2.1 Bibel-Hub (`RitmoBibel`, `src/App.jsx:20804`)

- Kopf: Ressort **„Wissen“**, Titel **„Bibel“**, Vorspann **„Regeln,
  Taktik und alles dazwischen.“**, Icon Buch.
- Darunter eine Spalte `HubBigCard` (Abstand 14 pt, `src/App.jsx:20658`):
  Glaskarte Radius 20, Innenabstand 20/18, links Glaskreis 52 pt mit
  weißem Glyph, Titel Times fett 22 pt, Beschreibung 13 pt kursiv `T.t2`,
  rechts Chevron. Gedrückt: Hintergrund `T.glassHi`. Einblenden
  gestaffelt (`.fu`, Verzögerung 0,02 / 0,06 / 0,08 / 0,1 s).

| Karte | Beschreibung | Glyph | Ziel |
|---|---|---|---|
| Regelwerk | Padel-Regeln, Formate, Begriffe. | Buch | `nav('rules')` |
| Journey | Tipps & Tricks, Taktik, Material. | Journey | `nav('journey')` |
| Taktik-Board | Spielzüge in 3D — ziehen, abspielen, Wetter wechseln. | Courts | **nur wenn `TACTICS_ON`** (derzeit `false`, `src/App.jsx:20802`) |
| App FAQ | Häufige Fragen zur RITMO App. | Buch | `app-faq` |

- Unten die Tab-Leiste (aktiv „Bibel“). Liste scrollt, unten 120 pt Luft.
- **SwiftUI:** `ScrollView { VStack(spacing:14) { HubCard… } }` über
  `PhotoBackdrop`. `TACTICS_ON` als Build-Flag (`#if TACTICS`) oder
  einfach weglassen (siehe 5.3).

### 2.2 Landing-Seite (`WissenLanding`, `src/App.jsx:84`)

Der Einstieg vor dem ersten Lesen. Aufbau von oben:

1. `ScreenHeader` mit Ressort **„Bibel“**, Titel und Vorspann (Tabelle
   unten), rechts das `QuestionToggle`.
2. **Bild als gerahmte Karte**: Höhe `clamp(200, 34 % Bildschirmhöhe,
   340)`, Radius 22, Haarlinie `T.glassLine`, Schatten `0 18 40
   rgba(0,0,0,.45)`, Bild `cover`.
3. **Schlagzeile** in der kursiven Antiqua, 46 pt, Zeilenhöhe 1,02,
   26 pt Abstand nach oben.
4. Orange Strich 34 × 2 pt (Verlauf orange → transparent), 14 pt Abstand.
5. **Text** 16 pt, Deckkraft .86, Zeilenhöhe 1,6.
6. **Knopf** volle Breite, Pille, orange, Schrift schwarz 16/800,
   Innenabstand 16: „{cta} ›“.
7. Leiste: Home links, rechts runder Knopf mit Pfeil-im-Kreis (gleiche
   Aktion wie der große Knopf, Bedienungshilfe-Label `ctaLabel`).

| Teil | Titel / Vorspann | Bild | Schlagzeile | Text | Knopf |
|---|---|---|---|---|---|
| Regelwerk | Regelwerk / Padel-Regeln, Formate, Begriffe. | `regelwerkhero.jpeg` | Padel Up | Die Regeln zu verstehen ist die Basis für jedes gute Spiel. Wer sie verinnerlicht hat, spielt entspannter, fairer und kann sich auf das Wesentliche konzentrieren — Strategie, Schlagwahl, Teamwork. | Zum Regelwerk |
| Journey | Journey / Tipps & Tricks für dein Padel-Spiel. | `journeyhero.jpeg` | Spielsinn | Regeln sind die Pflicht, Spielsinn ist die Kür. Wer Schlagwahl, Position und Material versteht, gewinnt nicht über Power, sondern über Köpfchen — und genau dorthin führt diese Sektion. | Zur Journey |

Einblenden: Bild und Schlagzeile `.fi` (0,34 s Fade), Text und Knopf
`.fu` (0,62 s Fade + 8 pt Aufstieg), Verzögerungen 0 / 0,05 / 0,15 /
0,22 s.

### 2.3 Inhaltsverzeichnis (`WissenList`, `src/App.jsx:21487`)

Regelwerk und Journey teilen dieselbe Übersicht.

- Kopf: Ressort **„Bibel“**, Titel „Regelwerk“ bzw. „Journey“, Vorspann
  **„Was auf dem Platz gilt — und wie die Turnierformate laufen.“** bzw.
  **„Wie du besser spielst — Technik, Taktik, Ausrüstung.“**, rechts das
  `QuestionToggle`.
- Kapitel nach `group` gruppiert, in Reihenfolge des ersten Auftretens.
  Je Gruppe eine `SectionRule` (Antiqua kursiv 25 pt + Haarlinie darunter)
  und **eine** Glaskarte (Radius 22). Einblenden je Gruppe um 60 ms
  versetzt.
- Je Kapitel eine Zeile (Knopf, Innenabstand 16/18, Abstand 16,
  Trennlinie `T.glassSep` ab der zweiten Zeile):
  - **Nummer** zweistellig („01“), Times kursiv fett 30 pt, orange,
    feste Breite 38, Ziffern tabellarisch. **Die Nummern laufen über
    alle Gruppen durch** (wie die Kapitelseiten zählen).
  - Titel Times fett 20 pt, darunter Vorspann 13 pt kursiv `T.t2`.
  - Chevron 16 pt `T.t2`.
  - Gedrückt: Hintergrund `T.glassHi`. Haptik-Tick beim Tippen.
- Die Kapitel-Icons stehen **nicht** in der Liste, nur groß auf der
  Kapitelseite.
- Leiste: Home links, rechts Buch „Zur Bibel“.
- Journey: die Zeile „Spielstile“ öffnet `journey-spielstile`, alle
  anderen den Blätterer.

**SwiftUI:** `ScrollView` mit `ForEach(groups)` → `SectionRule` +
`VStack(spacing:0)` in einer Glaskarte. Zeile als `Button` mit eigenem
`ButtonStyle` (gedrückt = helleres Glas).

### 2.4 Der Blätterer (`ChapterPager`, `src/App.jsx:21125`)

Regelwerk, Journey und die Spielstil-Detailseiten haben **einen Rahmen,
der stehen bleibt** (Foto, Kopf, Leiste). Die Kapitel liegen
nebeneinander auf einer Bahn. Früher war jedes Kapitel ein eigener
Screen; Weiter hieß Abbauen und Neubauen, alles blendete neu ein. Das
soll auf iOS nicht wiederkommen.

**Aufbau**

- Oberer Abstand `safe-area + 54 pt`, Foto `dim .38`.
- Kopf (Innenabstand 0/22/14):
  - Zeile 1: **„{unit} {n} von {N}“** (`unit` = „Kapitel“ bzw.
    „Spielstil“), 13 pt kursiv `T.t2`, Ziffern tabellarisch.
  - Titel Antiqua kursiv fett **34 pt**, Zeilenhöhe 1,08, darunter
    Vorspann 14 pt kursiv `T.t2`.
  - Rechts ein Kreis 54 pt (`T.glassHi`, Haarlinie) mit dem Kapitel-Icon.
  - Darunter **ein Segment je Kapitel**: Höhe 3, Abstand 4, Radius 2,
    Grund `T.glassLine`, Füllung orange von links (`scaleX`), 16 pt
    Abstand nach oben.
- Darunter die Bahn (füllt den Rest), unten die Leiste: Home links,
  rechts Buch bzw. Journey-Glyph „Zurück zur Übersicht“.

**Mechanik (exakt so nachbauen)**

- Gerendert werden nur **Kapitel `idx−1`, `idx`, `idx+1`**, geschlüsselt
  nach Kapitel-id. Der Nachbar wird beim Blättern zum aktuellen, ohne neu
  gebaut zu werden (Szene läuft weiter, Scrollposition bleibt). Jede
  Seite hat einen **eigenen Scroller**; Zurückblättern landet an der
  alten Stelle.
- Lage einer Seite: `translateX((i − idx) · 100 % + dx)`.
- **Geste:** Achse entscheidet sich ab 8 pt Bewegung, waagerecht wenn
  `|dx| > 1,2 · |dy|`; sonst gehört die Geste dem Scroller. Am ersten
  bzw. letzten Kapitel Gummiband `dx · 0,28`. Geschwindigkeit `v`
  (pt/ms) aus dem letzten Bewegungsschritt.
- **Loslassen:** weiter, wenn `dx < −0,22 · Breite` oder (`|v| > 0,45`
  und `v < 0` und `dx < −20`); zurück spiegelbildlich; sonst
  zurückschnappen. Beim Wechsel Haptik-Tick (`buzz(6)`).
- **Animation:** `PG_MS = 440` ms, Kurve `--ease-ios` =
  `cubic-bezier(.32,.72,0,1)`. Während sie läuft, ist die Bahn gesperrt
  (`busy`). **Erst danach** springt der Index um, und im selben Bild
  steht `dx` wieder auf 0 — die Seiten liegen dann genau dort, wo sie
  schon waren, nichts zuckt.
- **Der Kopf rechnet mit der Bahn:** `p = idx − dx / Breite`
  (begrenzt auf 0…N−1).
  - Segment `i` füllt sich zu `clamp(p − i + 1, 0, 1)` — also stetig.
  - Titel/Vorspann der drei nahen Kapitel liegen übereinander
    (`gridArea 1/1`), Deckkraft `max(0, 1 − |p − i| · 1,7)`, Versatz
    `(i − p) · 36 pt`.
  - Icon: Deckkraft `max(0, 1 − |p − i| · 1,6)`, Skalierung `0,7 + 0,3 ·
    Deckkraft`.
  - Angezeigte Nummer = `round(p) + 1`.
  - Knopf und Wischen laufen auf derselben Kurve (Knopf setzt
    `dx = −Breite` mit Animation).
- Die Seite meldet Titel, Vorspann und Icon über einen Kontext an den
  Blätterer (`PagerCtx`, `register`), sie zeichnet ihren Kopf nicht
  selbst.

**SwiftUI-Vorschlag**

```swift
struct ChapterPager<Page: View>: View {
    let ids: [String]
    @Binding var index: Int
    let unit: String                       // "Kapitel" | "Spielstil"
    let head: (String) -> PageHead          // Titel, Vorspann, Icon
    @ViewBuilder let page: (String, PagerNav) -> Page
    @State private var dx: CGFloat = 0
    @State private var busy = false
    // GeometryReader liefert die Breite W.
    // p = CGFloat(index) - dx / W, auf 0...ids.count-1 begrenzt.
    // ForEach([index-1, index, index+1].filter(valid), id: \.self) { i in
    //     page(ids[i], nav).offset(x: CGFloat(i - index) * W + dx)
    //       .id(ids[i]) }  // id = Kapitel-id, damit nichts neu gebaut wird
    // DragGesture(minimumDistance: 8) mit eigener Achsenentscheidung;
    // Commit: withAnimation(.timingCurve(0.32, 0.72, 0, 1, duration: 0.44))
    //   { dx = -W } completion: { index += 1; dx = 0 } (iOS 17: withAnimation(_:completionCriteria:_:completion:))
}
```

Hinweis: Eine `TabView(.page)` liefert das Mitlaufen des Kopfes nicht
(kein kontinuierliches `p`). `ScrollView(.horizontal)` mit
`.scrollTargetBehavior(.paging)` und `scrollPosition` wäre möglich, aber
der Kopf braucht den gebrochenen Offset (`onScrollGeometryChange`, ab
iOS 18). Die eigene `DragGesture`-Lösung oben ist am nächsten am Web.
Die Geste muss mit dem senkrechten Scroller der Seite koexistieren:
`simultaneousGesture` + Achsenentscheidung, waagerecht erst ab
`|dx| > 1,2·|dy|`.

### 2.5 Kapitelseite (`RulesDetailLayout`, `src/App.jsx:21227`)

Im Blätterer liefert sie nur die **Seite**:

- Eigener senkrechter Scroller, seitlich 22 pt.
- Optional oben die **Szene** (`visual`) in einer Glaskarte: Radius 22,
  Innenabstand 16, zentriert, 6 pt Abstand nach unten. Szenen: Abschnitt 4.
- Darunter der Text aus vier Bausteinen (Maße unten).
- **Blätter-Knöpfe** (30 pt Abstand nach oben, Lücke 10): links „‹ Zurück“
  als Glas-Pille (15/700, Innenabstand 14/16), rechts „Weiter ›“ orange
  mit schwarzer Schrift (15/800). Fehlt einer (erstes/letztes Kapitel),
  hält ein leerer Platzhalter die Seite. Mit `prevLabel`/`nextLabel`
  (Spielstile) sind es zwei Zeilen: klein „‹ Zurück“ bzw. „Weiter ›“
  (11 pt, 500, gedimmt), darunter der Name des Nachbarn (abgeschnitten
  mit …), Innenabstand 9/16.
- Unten 130 pt Luft (Leiste).

Außerhalb des Blätterers zeichnet dieselbe Komponente den ganzen Screen
(Kopf wie 2.4, eigene Wisch-Geste mit 70-pt-Schwelle, 220 ms). Dieser
Weg wird derzeit nirgends mehr benutzt — auf iOS nicht nachbauen.

**Die vier Textbausteine** (`src/App.jsx:21067–21099`). Wer ein Kapitel
schreibt, nimmt nur diese — dann sieht es von selbst aus wie die anderen.

| Baustein | Darstellung | JSON-Block |
|---|---|---|
| `RulesH` | Zwischenzeile: orange Strich 16 × 2 (Radius 1), 10 pt Lücke, Antiqua kursiv fett **24 pt**. 28 pt Abstand oben, 10 unten. | `{"h": "…"}` |
| `RulesP` | Absatz 15 pt, Weiß Deckkraft .86, Zeilenhöhe 1,65, 6 pt unten. `RulesB`/`<strong>` = fett 700 in `T.t1`. | `{"p": "… **fett** …"}` |
| `RulesUl` | Liste ohne Einzug; je Punkt 15 pt, Zeilenhöhe 1,6, links 18 pt, ein **oranger Punkt 6 × 6** bei 2 pt / 0,62 em, 7 pt Abstand. | `{"ul": ["…", …]}` |
| `RulesDef` | Begriff: Times fett 18 pt (aufrecht), darunter Erklärung 14,5 pt, Deckkraft .82, Zeilenhöhe 1,55. Links Haarlinie 2 pt `T.glassLine`, 12 pt Einzug, 12 pt unten. | `{"def": "…", "text": "…"}` |

**SwiftUI:** ein `enum ContentBlock: Decodable { case h(String), p(String),
ul([String]), def(term:String, text:String), … }` und eine
`ContentBlockView`. Fettdruck: `**…**` mit
`AttributedString(markdown:)` (Option `.inlineOnlyPreservingWhitespace`).

### 2.6 Kapitel mit Szene (`RulesChapter`, `RuleVisual`, `Rule3D`)

- `RulesChapter` (`src/App.jsx:21605`) holt Titel, Vorspann und Icon aus
  `RULES_CHAPTERS` (`src/App.jsx:21460`) und reicht die Szene durch.
- `RuleVisual` (`src/App.jsx:21560`): ist der Schalter **Einstellungen →
  Anpassung → „Regelwerk“ → „Animationen in 3D“** an
  (`ritmo_rules3d`, Vorgabe an, `src/App.jsx:17027`, Text: „Court,
  Aufschlag, Wände und die Formate als 3D-Szene — zum Drehen waagerecht
  ziehen. Aus: die flachen Zeichnungen, sparsamer im Akku.“) und kann
  das Gerät WebGL, läuft `Rule3D`, sonst die 2D-Szene.
- `Rule3D` (`src/App.jsx:21567`): die 2D-Szene läuft **unsichtbar**
  mit (Deckkraft 0; liefert Uhr, Platz und das Bedienungshilfe-Label),
  darüber ein Canvas, der je Bild das SVG der 2D-Szene liest. Während
  des Ladens `LoadBar` „3D wird geladen“. Waagerecht ziehen dreht die
  Kamera und stoppt die Weitergabe (sonst blättert das Kapitel).
- Nur die **neun Regelwerk-Kapitel** haben 3D. Journey-Kapitel zeigen
  immer 2D.

### 2.7 Schlagarten (`RulesGlossar`, `src/App.jsx:21819`)

Journey-Kapitel „Schlagarten“ (Gruppe Technik). Kein `visual`. Je Schlag
eine Glaskarte (Radius 16, Einblenden 60 ms versetzt):

- **Zeichnung(en)** oben (Innenabstand 16/14/12, Trennlinie darunter):
  eine Zeichnung volle Breite 180 pt hoch; zwei nebeneinander (Vorhand
  | Rückhand) je 150 pt hoch, Lücke 10, darunter das Label „Vorhand“ /
  „Rückhand“ (Centauri 10 pt, Laufweite 1,8, `T.t3`). Die Chiquita hat
  **keine** Zeichnung.
- Die Zeichnung ist schwarz-auf-transparent und wird **in `T.t1`
  eingefärbt** (CSS-Maske). Auftritt: beim ersten Sichtkontakt zieht sie
  sich von links ein (`clip-path inset(0 100% 0 0)` → `inset(0)`, 1,4 s
  `--ease-out-quint`, zweite Zeichnung 160 ms später). SwiftUI: Bild als
  Template, `.foregroundStyle(.white)`, Einzug per `.mask` mit einem
  Rechteck, dessen Breite von 0 auf 1 animiert.
- Text (Innenabstand 14): Titel Times fett 21 pt; Beschreibung 12 pt
  `T.t2`, Zeilenhöhe 1,5; darunter ein Kasten „**Haltung:** …“ (11 pt
  `T.t3`, Grund `T.card2`, Radius 6, links orange Linie 2 pt).
- Danach `RulesH` „Weitere Begriffe“ und sechs `RulesDef` (Text in 3.4).

Daten: `bibel.json → data.shots` (Tabelle in 3.4).

### 2.8 Schlägerformen (`RacketShapes`, `src/App.jsx:22763`)

Im Journey-Kapitel „Schläger“ unter „Drei Hauptformen“. Glaskarte
Radius 20, Innenabstand 18/14:

- Oben eine **Achse**: „KONTROLLE“ (Centauri 10, `T.t2`) — Linie mit
  Verlauf `T.t3` → orange und Pfeilspitze — „POWER“ (orange).
- Darunter drei Spalten (Lücke 6): Zeichnung in festem Rahmen **132 pt
  hoch**, Breite = Höhe × Seitenverhältnis der Datei (`RACKET_RATIO`);
  Name Times fett 19; zwei bis drei Stichpunkte 11,5 pt `T.t2`
  zentriert. Einzug wie die Schlagarten, 160 ms versetzt.
- Im Web sind die Schläger **kein** Maskenbild, sondern `<img>` mit
  `filter:invert(1)` in festen Pixeln — als Maske standen sie auf dem
  iPhone gestaucht. In SwiftUI gibt es das Problem nicht: Template-Bild,
  `.resizable().aspectRatio(ratio, contentMode: .fit).frame(height:132)`.

### 2.9 RITMO DNA (`JourneyRitmoDNA`, `src/App.jsx:22408`)

Erstes Journey-Kapitel. Statt einer Szene eine **Wortmarke**: „RITMO“
weiß + „DNA“ orange (je 40 pt, 900, Laufweite −1), darunter „Kenne
deinen Stil. Finde deinen Rhythmus.“ (13 pt `T.t2`). Danach
(Reihenfolge = `blocks` in `bibel.json`):

1. Einleitung 16 pt `T.t2`.
2. Zwischentitel als `SectionTitle` (10 pt, 800, Versalien, Laufweite
   1,5, orange) — **„1. Matching-Ebenen“**, Unterzeile, dann je
   `MATCHING_LEVELS`-Eintrag eine Glaskarte (Radius 15): Kreis 42 pt in
   der Eintragsfarbe (Grund 13 % Deckkraft, Kontur 1,5) mit dem Symbol,
   Name 16/900 in der Farbe, Untertitel 10 pt Versalien `T.t3`, Text
   12 pt `T.t2`.
3. **„2. Match Tier“**: je `MATCH_TIERS`-Eintrag eine Karte mit
   vollem Farbkreis 36 pt (Buchstabe weiß), Name 13/900 farbig,
   Untertitel, Text 11 pt, Sterne `★★★★☆` in der Farbe.
4. **„3. Level Matters“**: eine Glaskarte mit je `PLAYER_LEVELS` einer
   Zeile (Farbblock 44 × 36 mit „L1“…, Label in Versalien farbig,
   Text 11 pt), darunter ein Hinweis-Kasten „**Warum?** …“.
5. **„Beispiele“**: drei Karten (Titel Antiqua 21, rechts Tier-Kürzel
   in Tier-Farbe, zwei Pillen in den Stilfarben mit „+“ bzw. „vs“
   dazwischen, Text 12 pt).
6. **„So funktioniert RITMO DNA“**: vier nummerierte Schritte (Kreis
   32 pt, `T.oSoft`, Kontur orange; Titel 16/800, Text 12 pt).

Hinweis: Dieses Kapitel ist älter als die Magazin-Sprache (eigene Farben
in Hex, `SectionTitle` statt `RulesH`). Auf iOS die Inhalte übernehmen,
die Darstellung darf an die anderen Kapitel angeglichen werden
(Zwischentitel als `RulesH`). Die Hex-Farben sind Inhaltsfarben, keine
Theme-Rollen.

### 2.10 Spielstile — das Spektrum (`JourneySpielstileList`, `src/App.jsx:21979`)

- Kopf: Ressort **„Journey“**, Titel **„Spielstile.“** (mit Punkt),
  Vorspann **„Wo stehst du? Sieben Typen zwischen Angriff und Abwehr,
  Kopf und Bauch.“**
- **Spektrum-Karte**: Glas, Radius 24, **372 pt hoch**. Ein Achsenkreuz
  aus Haarlinien (`T.glassSep`, 26 pt vom Rand). Achsenbeschriftung
  Centauri 8 pt, Laufweite 1,6, `T.t2`: oben „KOPF“, unten „BAUCH“, links
  „ABWEHR“ (um −90° gedreht), rechts „ANGRIFF“ (um 90° gedreht).
  Innenfläche mit Rand links/rechts 46, oben 40, unten 58. Jeder Typ
  sitzt bei `STYLE_GUIDE[id].pos` = `[x %, y %]` dieser Innenfläche
  (Mittelpunkt): Poster 42 pt breit (der eigene Typ 50 pt mit orangem
  2-pt-Ring und orangem Schein), darunter der Vorname (vor „ / “) in
  Times fett 12,5. Der eigene Typ (`profile.styleType`) ist orange und
  liegt oben. Einblenden 80 + i·45 ms.
- Darunter 13 pt kursiv `T.t2`: „Orange markiert: dein Typ aus dem
  Quiz.“ bzw. ohne Typ „Tippe einen Typ an.“
- **Simulator-Karte** (Glas, Radius 20): oranger Kreis 42 pt mit
  Play-Dreieck, Ressort „SIMULATOR“ (Centauri 8, orange), Titel „Wer gegen
  wen?“ (Times fett 19), Text „Sieh zu, wie die Typen mit- und
  gegeneinander spielen.“ (12,5 pt `T.t2`), Chevron. Öffnet `style-sim`.
- `SectionRule` **„Alle sieben“**, dann eine Glasliste: Nummer „01“…
  (Antiqua kursiv 22, orange, Breite 30), Name Times fett 19 (eigener
  Typ mit Pille „DU“ schwarz auf orange), Unterzeile 12,5 kursiv
  „{subtitle} · „{tagline}““, Chevron.
- Leiste: Home, rechts Journey-Glyph „Zurück zur Journey“.
- Reihenfolge überall `STYLE_ORDER` =
  `chico, toro, individuoso, muro, fantasma, motor, hysterica`.

### 2.11 Spielstil-Detail mit drei Reitern (`JourneySpielstile`, `src/App.jsx:22249`)

Seiten des Blätterers mit `unit="Spielstil"`. Kopf: Titel = Name
(„Chico / Chica“), Vorspann = Untertitel („Der Allrounder“), Icon = das
Poster 38 pt (Radius 6). Die Blätter-Knöpfe nennen den Nachbarn
(`prevLabel`/`nextLabel`).

- **Reiter** als Glas-Kapsel (Innenabstand 4): **„Der Typ“ | „Als
  Partner“ | „Als Gegner“** — feste Wörter, nicht „Mit Individuoso“
  (lief aus dem Reiter). Aktiv: weiße Pille, schwarze Schrift 13,5/700;
  inaktiv transparent `T.t2`. Wechsel mit Haptik und `.fi`-Einblenden
  des Inhalts.
- **Reiter „Der Typ“:**
  1. Glaskarte (Radius 22, Innenabstand 14): Poster 128 pt breit
     (Radius 10) links; rechts Leitspruch „„{tagline}““ in Antiqua 23,
     Haarlinie, darunter die drei `kernwerte` mit Punkt in der
     Akzentfarbe des Typs (13,5 pt).
  2. Ist es der eigene Typ: „Das ist dein Typ aus dem Quiz.“ (13 pt
     kursiv orange).
  3. `typ.lead` als Ansage (Antiqua kursiv 29, 22 pt oben), darunter
     `typ.text` (15 pt, .86, Zeilenhöhe 1,62).
  4. Glaskarte mit den **vier Skalen** (`STYLE_SCALES` = Abwehr–Angriff,
     Sicherheit–Risiko, Kopf–Bauch, Lange Punkte–Kurze Punkte; Werte
     `scales` 0–100): je Skala oben links/rechts die Pole (Centauri 8),
     darunter eine Haarlinie 2 pt und ein oranger Punkt 16 pt mit
     Schein bei `v %` (`left: calc(v% − v·0,16 px)`), Übergang 0,6 s.
     Bedienungshilfe: „{l} bis {r}: eher {l}“ (v<34) / „eher {r}“ (v>66)
     / „dazwischen“.
  5. Zweispaltige Glaskarte **„STÄRKEN“** (orange) | **„SCHWÄCHEN“**
     (`T.t2`), je drei Punkte (14 pt), dazwischen eine Haarlinie.
  6. `RulesH` „Lieblingsschläge“, dann die `typ.shots` als Glas-Chips
     (13 pt, Radius 999), darunter „Seite: {side}“ (13,5 kursiv).
  7. `RulesH` „Passt zu“, Glasliste aus `mit.partners`
     (`[id, Begründung]`): Poster 44, Name Times fett 18, Begründung
     13 pt `T.t2`, Chevron. **Tippen springt zu diesem Typ**
     (`onPartnerJump` → `journey-spielstil-<id>`).
- **Reiter „Als Partner“ / „Als Gegner“:** `lead` (Antiqua 29), `text`,
  dann `StyleTips` (`src/App.jsx:22233`): Glaskarte, drei Zeilen mit
  Nummer „01“ (Antiqua 22 orange), Titel Times fett 18, Satz 14 pt (.74).

**`StylePoster`** (`src/App.jsx:21964`): Seitenverhältnis **422 : 486**,
`cover`, Radius nach Aufrufer. Fehlt das Bild (Hysterica hat keins)
oder schlägt das Laden fehl: **Karton** `#F1E9D8` mit dem Symbol des
Typs in seiner Akzentfarbe, Schriftgröße 42 % der Breite.

### 2.12 Simulator „Wer gegen wen?“ (`StyleSim`, `src/App.jsx:22073`)

Nur ansehen, nichts wird gerechnet. Foto `dim .55`, darüber **ein
Canvas über den ganzen Screen** (3D, siehe 5.2).

- **Übersicht** (oben, blendet im Kino aus): Ressort „SIMULATOR“
  (Centauri 10, orange), Titel „Wer gegen wen?“ (Antiqua 30). Zwei
  Poster-Reihen: „TEAM OBEN“ (Auswahl-Ring blau) und „TEAM UNTEN“
  (Ring orange), je sieben Poster 43 pt, nicht gewählte Deckkraft .42.
  Tippen auf ein Poster: das ältere der beiden gewählten fällt raus
  (`[t[1], id]`); ein schon gewähltes antippen tut nichts.
- **Szenenliste** (unten, über der Leiste): Glasliste, je Szene Poster
  30, Titel Times fett 17, Unterzeile 12,5 `T.t2` (eine Zeile), rechts
  ein Play-Kreis 30 pt (Kontur orange, wenn schon gesehen).
- Zwischen Auswahl und Liste zeigt der Canvas den Court **von oben in
  einem Band**; das Band wird gemessen (`setBand([oben, Höhe])` in
  Anteilen der Canvas-Höhe, per `ResizeObserver`).
- **Kino** (Tipp auf eine Szene): Kamera fährt tief hinter das untere
  Team. Schwarze Verläufe oben (96 pt + Safe Area) und unten (300 pt).
  Oben links: Team oben in Blau, „gegen“ (`T.t2`), Team unten in Orange
  (Centauri 8,5). Unten zentriert: vor dem ersten Schritt Ressort mit
  dem Heldennamen (orange) und „{Titel}.“ in Antiqua 29; danach der
  **Satz des Schritts** (Antiqua 29), darunter 13 pt kursiv „Zug n von N
  · tippen pausiert“ bzw. „Pausiert · tippen spielt weiter“ und ein
  Fortschrittsbalken 2 pt (orange). Rechts oben ✕ (Glaskreis 42).
  Tippen auf den Canvas pausiert. Am Ende geht es von selbst zurück,
  die Szene gilt als gesehen (nur für diese Sitzung).
- Gespeichert: `ritmo_sim_teams` = `{bottom:[id,id], top:[id,id]}`;
  ungültig → `defaultTeams(profile.styleType)`.
- Kein WebGL: Fehlertext „Dein Gerät kann kein 3D (WebGL) darstellen.“
  bzw. „Der Simulator ließ sich nicht laden.“

### 2.13 Taktik-Board (`TacticsBoard`, `src/App.jsx:20861`) — ausgeblendet

`TACTICS_ON=false`: Route und Engine existieren, die Karte im Hub fehlt.
Kurzbeschreibung für später: Vollbild-3D (dunkler Grund `#0b0f18`),
Kopf mit Zurück-Kreis, Ressort „TAKTIK-BOARD“, Name des Spielzugs
(Antiqua 30), „Schritt n von N · Label“. Rechts fünf Wetter-Knöpfe
(Sonne, Regen, Nacht, Nebel, Schnee). Erstbesuch-Hinweis „Spieler und
Ball ziehen, um sie zu versetzen. Leere Fläche ziehen dreht die Insel,
zwei Finger zoomen. / Verstanden“. Unten ein Dock: oranger Play/Pause-
Kreis, Zeitleiste der Schritte (Punkte mit Linie, Label), Werkzeuge
„Spielzug“ (Sheet „Was üben wir?“), Kamera (Schräg/Oben/Flach/Spieler),
„Schritt“ (+, bis 8), „Löschen“ (bis 2), „Zurück“ (Spielzug
zurücksetzen). Laden: „Die Insel wird gebaut …“; ohne 3D: „Kein 3D.“
Speicher: `ritmo_tactics`, `ritmo_tactics_wx`, `ritmo_tactics_play`,
`ritmo_tactics_hint`. **Empfehlung: in Version 1 weglassen** (5.3).

### 2.14 App-FAQ (`AppFAQ`, `src/App.jsx:5235`)

- Kopf: Ressort „Bibel“, Titel „App FAQ“, Vorspann „Häufige Fragen,
  kurze Antworten.“
- **Suchfeld** als Glas-Pille: Lupe, Platzhalter „Frage suchen…“, ohne
  Autokorrektur, ✕-Knopf zum Leeren. Durchsucht **Fragen und Antworten**
  (Kleinschreibung, `includes`); Treffer werden markiert (`Hl`).
- Ohne Treffer: „Dazu steht hier noch nichts.“ (15 pt kursiv, mittig).
- Gruppen mit `SectionRule` (erste 18, weitere 24 pt Abstand) und je
  einer Glaskarte. **Akkordeon**: Frage 15,5/700; rechts ein Kreis 26 pt
  mit „+“, offen orange mit schwarzem „+“, um 45° gekippt (= ✕);
  Antwort 14,5 pt (.82, Zeilenhöhe 1,6) klappt per Höhe auf. Nur eine
  Frage offen. Bei Suche mit sehr wenigen Treffern (Anzahl Fragen +
  Gruppen ≤ 2) sind die Treffer automatisch offen.
- Leiste: Home, rechts Buch „Zurück zur Bibel“.
- **Wichtig für iOS:** Die Antworten nennen Wege in der App, wie sie
  beschriftet sind („Einstellungen → Steuerung → Timer-Klingelton“).
  Ändert die iOS-App eine Beschriftung, die FAQ mitziehen. Antworten,
  die nur fürs Web gelten (z. B. Bluetooth-Ring über Tastatur-Events),
  beim Portieren prüfen.

---

## 3. Inhalte als portierbare Daten

### 3.1 Empfohlenes Format

- **JSON-Dateien im App-Bundle**, eine je Bereich, so wie sie in
  [content/](content/) liegen. Laden mit `Bundle.main.url(forResource:)`
  + `JSONDecoder` beim ersten Zugriff (statisch, `@MainActor`-frei, z. B.
  `enum Content { static let bible: Bible = load("bibel") }`).
- Texte, die übersetzt werden sollen, später in einen String Catalog
  ziehen. Für Version 1 reicht Deutsch direkt aus dem JSON.
- Fettdruck steht als `**…**` im Text → `AttributedString(markdown:)`.
- Felder, die im Web auf JSX zeigen (`icon: "BookIcon"`, `visual.scene:
  "SceneCourt"`), sind **Schlüssel**, die die iOS-App auf eigene Views
  abbildet (`switch scene { case "SceneCourt": CourtScene() … }`).
- Alternative für kleine Mengen: Swift-Literale. Für die Bibel (~45 kB
  Text) und die Spielstile (~34 kB) ist JSON besser — Redaktion ohne
  Neukompilieren der Logik, und das Export-Skript hält Web und iOS
  synchron.

| Datei | Inhalt | Web-Quelle |
|---|---|---|
| `bibel.json` | Hub-Karten, Landings, Regelwerk + Journey (Kapitel mit Blöcken), Schlagarten, Schlägerformen, DNA-Tabellen | `src/App.jsx` |
| `faq.json` | `APP_FAQ` | `src/App.jsx:5201` |
| `styles.json` | `STYLE_ORDER`, `STYLE_SCALES`, `PADEL_STYLES`, `STYLE_GUIDE`, `STYLE_IMAGES`, `MATCH_TIER_META` | `src/padelStyles.js` |
| `quiz.json` | `PADEL_QUIZ` + Auswertung | `src/padelStyles.js:334` |
| `skills.json` | `SKILL_DESCRIPTIONS` | `src/skillDescriptions.js` |
| `legal.json` | `STAND`, `OPERATOR`, `LEGAL_SECTIONS` | `src/legal.js` |
| `whatsnew.json` | `RELEASES` | `src/whatsNew.js` |
| `events.json` | `EVENTS` | `src/events.js` |
| `wallpapers.json` | `WALLPAPERS`, `GRAIN_URL` | `src/wallpapers.js` |
| `covers.json` | `COVERS`, `COVER_MAX` | `src/utils.js:233` |
| `formats.json` | `FORMATS`, `FORMAT_RULES`, `WIN_LINES` | `src/tournament.js:375`, `:389`, `:993` |
| `style-plays.json` | `STYLE_PLAYS` + Beispielausgabe von `scenesFor`/`defaultTeams` | `src/stylePlays.js` |
| `tactics-plays.json` | `PLAYS`, `WEATHERS` des Taktik-Boards | `src/tactics3d.js:28`, `:57` |

**Swift-Modelle (Vorschlag)**

```swift
enum ContentBlock: Decodable {
    case h(String), p(String), ul([String]), def(term: String, text: String)
    case list(String)              // Daten stehen in bible.data[name]
    case items([NumberedStep])      // "So funktioniert RITMO DNA"
    case examples([DnaExample])
    case note(label: String, text: String)
    case component(String)          // z. B. "RacketShapes"
    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: AnyKey.self)
        if let v = try c.decodeIfPresent(String.self, forKey: "h") { self = .h(v); return }
        if let v = try c.decodeIfPresent(String.self, forKey: "p") { self = .p(v); return }
        if let v = try c.decodeIfPresent([String].self, forKey: "ul") { self = .ul(v); return }
        if let t = try c.decodeIfPresent(String.self, forKey: "def") {
            self = .def(term: t, text: try c.decode(String.self, forKey: "text")); return }
        // … list / items / examples / note / component analog
        throw DecodingError.dataCorrupted(.init(codingPath: d.codingPath, debugDescription: "Block"))
    }
}
struct Chapter: Decodable, Identifiable {
    let id, group, title, sub: String
    let icon: String?               // Glyph-Schlüssel
    let visual: Visual?             // { scene, props, threeD } | { custom }
    let blocks: [ContentBlock]?     // nil bei "spielstile"
}
struct PadelStyle: Decodable {      // styles.json → PADEL_STYLES[id]
    let name, subtitle, tagline, desc: String
    let kernwerte, strengths, shots, weaknesses: [String]
    let partners: [Partner]         // {id, why}
    let persona, watchout, counter: String
    let accent, card, text, symbol: String
}
struct StyleGuide: Decodable {      // STYLE_GUIDE[id]
    let pos: [Double]; let scales: [Double]; let side: String
    let typ: Typ; let mit: Mit; let gegen: Gegen
    struct Typ: Decodable { let lead, text: String; let strengths, weaknesses, shots: [String] }
    struct Mit: Decodable { let lead, text: String; let tips: [[String]]; let partners: [[String]] }
    struct Gegen: Decodable { let lead, text: String; let tips: [[String]] }
}
```

`tips` und `partners` sind Paare `[Titel, Satz]` bzw. `[id, Begründung]`
— als `[[String]]` dekodieren und in eine Struktur umsetzen.

### 3.2 Das Export-Skript (`tools/export-content.mjs`)

Liegt unter [tools/export-content.mjs](tools/export-content.mjs),
getestet mit Node 22. Aufruf **im Repo-Wurzelverzeichnis** nach
`npm install`:

```bash
npm install                               # holt u. a. @babel/parser und three
node docs/ios/tools/export-content.mjs    # schreibt docs/ios/content/*.json
node docs/ios/tools/export-content.mjs ~/Xcode/Ritmo/Resources/Content   # anderes Ziel
```

Was es tut:

1. **Reine Datenmodule** (`padelStyles.js`, `skillDescriptions.js`,
   `legal.js`, `whatsNew.js`, `events.js`, `wallpapers.js`,
   `stylePlays.js`, `tournament.js`, `utils.js`) werden per `import()`
   geladen und unverändert als JSON geschrieben. Dabei gilt, was beim
   Laden passiert: `padelStyles.js:328` überschreibt `strengths`,
   `weaknesses`, `shots`, `partners` in `PADEL_STYLES` aus
   `STYLE_GUIDE` — die exportierten Werte sind also schon die
   gültigen. `tactics3d.js` braucht `three` (nach `npm install` da);
   fehlt es, wird `tactics-plays.json` übersprungen.
2. **Der Fließtext** von Regelwerk und Journey steht als JSX in
   `src/App.jsx`. Das Skript parst die Datei mit `@babel/parser`, sucht
   die Kapitel über `RULES_CHAPTERS`/`JOURNEY_CHAPTERS` und
   `RULES_COMPS`/`JOURNEY_COMPS` und übersetzt das JSX in Blöcke
   (`RulesH`→`h`, `RulesP`→`p`, `RulesUl`→`ul`, `RulesDef`→`def`,
   `SectionTitle`→`h`, `X.map(…)`→`list`, reiner Text→`p`).
   Sonderfälle, die das Skript ausdrücklich behandelt: „Weitere Formate“
   liest zur Laufzeit `FORMAT_RULES` (wird ausgeschrieben), die
   DNA-Beispielkarten und der „Warum?“-Kasten werden strukturiert, die
   Schlagarten kommen aus dem lokalen `shots`-Array von `RulesGlossar`.
3. Ausgabe: formatiertes JSON mit `_source`-Feld je Datei.

**Grenzen:** Ein neues Kapitel mit eigenem Layout (nicht aus den vier
Bausteinen) erscheint als Folge von `p`-Blöcken oder `component`.
Nach dem Lauf kurz `git diff docs/ios/content` ansehen. Die Dateien in
`content/` enthalten nur Inhalte, keine Schlüssel oder Geheimnisse
(die E-Mail im Impressum ist öffentliche Betreiberangabe).

### 3.3 Regelwerk — alle Kapitel

Reihenfolge = `RULES_ORDER` = `court, aufschlag, waende, zaehlung,
fairplay, americano, mexicano, formate, rotation`. Gruppen: **Das
Spiel** (01–05), **Turnierformate** (06–09). Icons je Kapitel
(`RULES_CHAPTERS`, `src/App.jsx:21460`): Courts, Target (orange),
Scan-Linie, Schriftrolle (orange), Hand (orange), Pokal, Target
(orange), Pokal, Stoppuhr (orange).

Darstellung unten: **▸** = `RulesH`, `- ` = `RulesUl`, `> **Begriff** —`
= `RulesDef`, sonst `RulesP`.

#### 01 · Court & Ausrüstung

*Gruppe:* Das Spiel · *Vorspann:* „Maße, Wände, was erlaubt ist“ · id `court` · Komponente `RulesCourt` (src/App.jsx:21618) · Szene: `SceneCourt` · in 3D umschaltbar

**▸ Der Platz**

- 20 × 10 m, durch das Netz in zwei Hälften geteilt
- Netz: 88 cm hoch in der Mitte, 92 cm an den Pfosten
- Aufschlaglinie 6,95 m vom Netz — also gut 3 m vor der Rückwand
- Die Mittellinie teilt das Aufschlagfeld in rechts und links

**▸ Die Wände**

> **Rückwand** — 3 m Glas, darüber 1 m Gitter — zusammen 4 m hoch.

> **Seitenwand** — An beiden Enden Glas (erst 3 m, dann 2 m hoch), dazwischen Gitter bis 3 m.

> **Gitter** — Gehört zum Spielfeld, springt aber unberechenbar ab. Was dort erlaubt ist, steht unter „Wände & Ballwechsel“.

**▸ Schläger & Ball**

- Schläger ohne Saiten, mit gelochter Fläche: höchstens 45,5 cm lang, 26 cm breit, 38 mm dick
- Die Schlaufe am Griff gehört ums Handgelenk — das ist Pflicht, kein Zubehör
- Der Ball sieht aus wie ein Tennisball, hat aber weniger Innendruck

Welche Schlägerform zu dir passt und was einen guten Ball ausmacht, steht in der Journey unter „Ausrüstung“.

**▸ Gespielt wird**

Immer im Doppel, zwei gegen zwei. Die Seiten und wer aufschlägt, entscheidet vor dem Match das Los — Münze oder Schläger drehen.

#### 02 · Aufschlag

*Gruppe:* Das Spiel · *Vorspann:* „Ablauf, Let, zwei Versuche“ · id `aufschlag` · Komponente `RulesAufschlag` (src/App.jsx:21645) · Szene: `SceneServe` · in 3D umschaltbar

**▸ Ablauf**

- Hinter der Aufschlaglinie stehen, zwischen Mittellinie und Seitenwand
- Den Ball in der eigenen Hälfte einmal aufspringen lassen
- Treffen auf oder unter Hüfthöhe
- Beim Schlag mindestens ein Fuß am Boden — die Linie nicht berühren
- Diagonal ins gegnerische Aufschlagfeld; die Linien zählen zum Feld

**▸ Nach dem Aufspringen**

- Der Aufschlag darf danach ans Glas prallen — er bleibt im Spiel
- Trifft er nach dem Aufspringen zuerst das Gitter, ist es ein Fehler
- Der Rückschläger muss ihn aufspringen lassen — kein Volley beim Return

**▸ Let — wiederholen**

Streift der Ball das Netz und landet trotzdem im richtigen Feld, wird der Aufschlag wiederholt — außer er trifft danach das Gitter, dann ist es ein Fehler. Wiederholt wird auch, wenn der Rückschläger noch nicht bereit war.

**▸ Zwei Versuche**

Pro Punkt gibt es zwei Aufschläge. Gehen beide daneben, ist das ein **Doppelfehler** und der Punkt geht an die Gegenseite.

**▸ Reihenfolge**

- Ein Spiel lang schlägt dieselbe Person auf
- Begonnen wird von rechts, danach wechselt die Seite mit jedem Punkt
- Nach jedem Spiel wechselt der Aufschlag zum anderen Team — und innerhalb des Teams reihum

#### 03 · Wände & Ballwechsel

*Gruppe:* Das Spiel · *Vorspann:* „Erst Boden, dann Wand“ · id `waende` · Komponente `RulesWaende` (src/App.jsx:21676) · Szene: `SceneWalls` · in 3D umschaltbar

**▸ Die Grundregel**

**Erst Boden, dann Wand.** Dein Ball muss in der gegnerischen Hälfte aufspringen, bevor er eine Wand berührt. Danach darf er von Glas und Gitter zurückkommen — auch von mehreren Wänden — und wird weitergespielt.

**▸ Erlaubt**

- Ball springt auf, prallt ans Glas, du spielst ihn zurück
- Volley vor dem Aufspringen — überall außer beim Return
- Den Ball gegen die eigene Wand spielen, damit er von dort übers Netz geht
- Einem Ball nachlaufen, der durch einen offenen Ausgang den Platz verlässt — sofern die Anlage dafür gebaut ist

**▸ Punkt verloren**

- Der Ball springt in deiner Hälfte zweimal auf
- Dein Schlag trifft direkt Wand oder Gitter der Gegenseite, ohne vorher aufzuspringen
- Der Ball berührt dich oder deinen Partner
- Du berührst das Netz oder greifst mit dem Schläger hinüber
- Ihr trefft den Ball zu zweit oder du zweimal hintereinander

**▸ Im Gitter stecken**

Bleibt ein regulär aufgesprungener Ball im Gitter hängen, geht der Punkt an das Team, das ihn gespielt hat.

#### 04 · Zählweise

*Gruppe:* Das Spiel · *Vorspann:* „Einstand, Golden Point, Tiebreak“ · id `zaehlung` · Komponente `RulesZaehlung` (src/App.jsx:21702) · Szene: `SceneScore` · in 3D umschaltbar

**▸ Punkte**

- 0 → 15 → 30 → 40 → Spiel
- Bei 40:40 heißt es Einstand — gewonnen ist das Spiel erst mit zwei Punkten in Folge
- Der erste Punkt nach dem Einstand ist der Vorteil

**▸ Golden Point**

Statt Einstand und Vorteil entscheidet bei 40:40 **ein einziger Punkt**. Das rückschlagende Team wählt, auf welcher Seite es annimmt. Viele Turniere spielen so; im Match-Setup stellst du ein, ob der Golden Point sofort gilt oder erst ab dem zweiten oder dritten Einstand.

**▸ Satz und Match**

- Ein Satz geht an das Team, das zuerst 6 Spiele mit 2 Vorsprung hat
- Bei 6:6 entscheidet der Tiebreak
- Best of 3: wer zwei Sätze gewinnt, gewinnt das Match

**▸ Tiebreak**

- Gewonnen hat, wer zuerst 7 Punkte mit 2 Vorsprung hat
- Wer dran ist, schlägt den ersten Punkt auf — danach wechselt der Aufschlag alle zwei Punkte
- Seitenwechsel nach jeweils 6 Punkten

**▸ Seitenwechsel**

Nach dem ersten, dritten, fünften … Spiel eines Satzes wechseln beide Teams die Seite.

#### 05 · Fair Play

*Gruppe:* Das Spiel · *Vorspann:* „Was auf dem Platz dazugehört“ · id `fairplay` · Komponente `RulesFairPlay` (src/App.jsx:21891) · Szene: `SceneFairPlay` · in 3D umschaltbar

**▸ Ansagen**

- Über Bälle auf deiner Seite entscheidest du — im Zweifel für die Gegenseite
- Ansagen sofort und deutlich, nicht erst nach dem nächsten Schlag
- Spielstand vor jedem Aufschlag laut sagen — das erspart jeden Streit

**▸ Während des Punkts**

- Rollt ein Ball vom Nachbarcourt herein: „Ball!“ rufen, der Punkt wird wiederholt
- Absprachen mit dem Partner ja, Rufe gegen die Gegenseite nein
- Netzroller oder Kantenball zu deinen Gunsten: kurz die Hand heben

**▸ Rund um den Platz**

- Nicht hinter einem laufenden Court vorbeigehen — warten, bis der Punkt vorbei ist
- Die Tür bleibt während des Spiels zu
- Nach dem Match: ans Netz, Hand geben, danke sagen

#### 06 · Americano

*Gruppe:* Turnierformate · *Vorspann:* „Wechselnde Partner, eigene Punkte“ · id `americano` · Komponente `RulesAmericano` (src/App.jsx:21731) · Szene: `SceneAmericano` · in 3D umschaltbar

**▸ Prinzip**

Doppel mit wechselnden Partnern: jede Runde wird neu gelost, gewertet wird jede:r einzeln. Wer gut spielt, sammelt Punkte — egal, mit wem.

**▸ So lost RITMO**

- Zuerst vermeiden: zweimal derselbe Partner
- Dann: zweimal derselbe Gegner
- Dann: überhaupt wiederholte Begegnungen — so trifft am Ende jede:r möglichst jede:n
- Sind mehr Leute da als Plätze, pausiert, wer bisher am seltensten pausiert hat

**▸ Gezählt wird**

- Jede Runde läuft auf Zeit; eingetragen wird, wie viele Punkte jedes Team gemacht hat
- Jeder Punkt deines Teams zählt für dich
- Im Einzelmatch gibt es „Split 21“: das Match endet, wenn beide Teams zusammen 21 Punkte haben — etwa 13:8

**▸ Sieger**

Je nach Wertung im Setup: die meisten **Punkte** oder die meisten **Siege**. Bei Gleichstand entscheidet die jeweils andere Zahl.

**▸ Passt für**

Gemischte Spielstärken und Gruppen, die sich kennenlernen wollen — jede:r spielt mit jedem.

#### 07 · Mexicano

*Gruppe:* Turnierformate · *Vorspann:* „Die Tabelle bestimmt die Paarung“ · id `mexicano` · Komponente `RulesMexicano` (src/App.jsx:21757) · Szene: `SceneMexicano` · in 3D umschaltbar

**▸ Prinzip**

Wie Americano, aber ab Runde 2 bestimmt die Tabelle, wer mit wem spielt. Die Matches bleiben dadurch eng — die Spitze spielt gegen die Spitze.

**▸ Paarung**

- Runde 1 wird gelost wie beim Americano
- Danach bilden je vier Tabellennachbarn einen Court
- Platz 1 + 4 gegen Platz 2 + 3, dann 5 + 8 gegen 6 + 7 und so weiter
- Bei Punktgleichstand ordnet RITMO so, dass möglichst neue Paarungen entstehen

**▸ Effekt**

- Starke Spieler:innen treffen auf ähnlich starke Gegner
- Innerhalb jedes Courts spielt der Beste mit dem Schwächsten zusammen
- Kaum klare Ergebnisse — jedes Match ist offen

#### 08 · Weitere Formate

*Gruppe:* Turnierformate · *Vorspann:* „Teams, Mixed, King of the Court, K.-o.“ · id `formate` · Komponente `RulesFormate` (src/App.jsx:21782) · Szene: `SceneKing` · in 3D umschaltbar

Neben Americano und Mexicano kennt RITMO fünf weitere Formate. Du wählst sie im ersten Schritt des Turnier-Assistenten.

**▸ Team-Americano**

> **Prinzip** — Feste Paare über das ganze Turnier, nur die Gegner rotieren.

> **Teams** — Nach Listen-Reihenfolge: 1+2, 3+4, … — dafür braucht es eine gerade Spielerzahl.

> **Paarung** — So gelost, dass jedes Team gegen jedes andere spielt, bevor sich eine Begegnung wiederholt.

> **Wertung** — Beide Team-Mitglieder bekommen dieselben Punkte.

**▸ Team-Mexicano**

> **Prinzip** — Feste Paare, Gegner nach Tabellenstand statt zufällig.

> **Teams** — Nach Listen-Reihenfolge: 1+2, 3+4, … — gerade Spielerzahl nötig.

> **Paarung** — Tabellennachbarn treffen aufeinander: 1. gegen 2., 3. gegen 4. und so weiter.

> **Wertung** — Beide Team-Mitglieder bekommen dieselben Punkte.

**▸ Mixicano**

> **Prinzip** — Mixed-Format: jedes Team besteht aus einer Person aus Gruppe A und einer aus Gruppe B.

> **Gruppen** — Zuweisung über den Knopf neben den Namen — als Damen/Herren oder als freie Gruppen A/B (z. B. stark/schwach). Mindestens zwei pro Gruppe.

> **Paarung** — Partner und Gegner wechseln jede Runde, die Gruppen-Mischung bleibt erhalten.

> **Wertung** — Individuell wie beim Americano.

**▸ King of the Court**

> **Prinzip** — Court 1 ist der Thron: wer gewinnt, rückt auf, wer verliert, rutscht ab.

> **Paarung** — Sieger steigen einen Court hoch, Verlierer einen runter; auf jedem Court wird neu gemischt. Welcher Court der King Court ist, legt ihr selbst fest.

> **Wertung** — Keine Punkte- oder Siegwertung: es gewinnt, wer am Ende auf dem King Court gewinnt. Dahinter zählt die Position — Verlierer King Court, Sieger des nächsten Courts und so weiter.

> **Mixed** — Optional: jedes Team eine Dame und ein Herr, dann steigen beide Leitern getrennt auf und ab.

> **Wichtig** — Jedes Match braucht einen Sieger — bei Gleichstand Golden Point spielen.

**▸ K.-o.-Turnier**

> **Prinzip** — K.-o.-System mit festen Teams: wer verliert, ist raus.

> **Teams** — Nach Listen-Reihenfolge: 1+2, 3+4, … — gerade Spielerzahl nötig.

> **Ablauf** — Jede Runde halbiert das Feld bis zum Finale; bei ungerader Team-Zahl gibt es ein Freilos.

> **Wichtig** — Unentschieden gibt es nicht — bei Gleichstand entscheidet der Golden Point.

#### 09 · Pausen & Wertung

*Gruppe:* Turnierformate · *Vorspann:* „Wer aussetzt und was es dafür gibt“ · id `rotation` · Komponente `RulesRotation` (src/App.jsx:21796) · Szene: `ScenePause` · in 3D umschaltbar

**▸ Wer pausiert**

- Mehr Leute als Plätze (Courts × 4)? Dann setzen die übrigen eine Runde aus
- Es pausiert, wer bisher am seltensten draußen war — bei Gleichstand entscheidet das Los
- Über das Turnier gleicht sich das aus: alle pausieren gleich oft

**▸ Was es dafür gibt**

Im Setup unter „Wenn jemand pausiert“:

> **Ausgleich** — Punkte-Wertung: der aufgerundete Mittelwert der Runde. Siege-Wertung: +1 Sieg für alle aus der unteren Tabellenhälfte.

> **Eigener Wert** — Ein fester Betrag je Pause, egal was auf den Courts passiert. In der Siege-Wertung zählen diese Punkte bei Gleichstand.

> **Nichts** — Eine Pause ist eine Runde ohne Punkte — härter, dafür ungeschönt.

**▸ Wo du es siehst**

- Unter den Courts steht, wer gerade pausiert — das ? daneben erklärt die aktive Regel
- In der Tabelle zeigt ein blauer Chip unter der Wertung, was gutgeschrieben wurde

> **Hinweis King of the Court:** Die Paarungsregel ist bestätigt und
> bleibt: Sieger einen Court hoch, Verlierer einen runter, auf jedem Court
> neue Partner (je ein Bleibender mit einem Ankommenden), siehe
> [03-spiellogik.md](03-spiellogik.md). Der Text oben stimmt damit. Nur die
> Web-Szene `SceneKing` (unten) lässt die Paare vereinfacht als Einheit
> wandern — auf iOS die Paare in der Szene nach der Bewegung neu mischen.

### 3.4 Journey — alle Kapitel

Reihenfolge im Blätterer = `JOURNEY_ORDER` = `ritmodna, glossar,
schlagwahl, angaben, aufstellungen, haende, schlaeger, baelle`
(„spielstile“ steht in der Liste, blättert aber nicht mit). Gruppen:
**Dein Spiel** (RITMO DNA, Spielstile), **Technik** (Schlagarten,
Schlagwahl), **Taktik** (Aufschlag-Taktik, Aufstellungen, Hand-Seiten),
**Ausrüstung** (Schläger, Bälle). Achtung: In der Liste zählt
„Spielstile“ als Nummer 02 mit; der Blätterer zählt ohne sie
(„Kapitel 2 von 8“ = Schlagarten).

#### 01 · RITMO DNA

*Gruppe:* Dein Spiel · *Vorspann:* „Dein Stil. Deine Chemie. Dein Rhythmus.“ · id `ritmodna` · Komponente `JourneyRitmoDNA` (src/App.jsx:22408) · Szene: Wortmarke: „RITMO“ (weiss) + „DNA“ (orange), je 40 pt / 900, darunter „Kenne deinen Stil. Finde deinen Rhythmus.“ (13 pt, t2)

RITMO DNA ist das System hinter den Partner- und Gegner-Matchings. Es kombiniert Spielstil-Chemie und Spielniveau zu einem Tier-Ranking — damit du weißt, wie gut Spieler:innen zusammenpassen.

**▸ 1. Matching-Ebenen**

Wie funktioniert das Matching?

*[Liste aus `MATCHING_LEVELS` — Daten siehe unten]*

**▸ 2. Match Tier**

Wie stark passt ihr zusammen?

*[Liste aus `MATCH_TIERS` — Daten siehe unten]*

**▸ 3. Level Matters**

Das Level entscheidet — gleiches Niveau, höherer Match-Tier.

*[Liste aus `PLAYER_LEVELS` — Daten siehe unten]*

*Warum?* Je größer die Level-Differenz, desto höher die Gefahr von Dominanz und desto stärker leidet die Chemie. Spieler:innen auf gleichem Niveau erleben mehr Vertrauen und Impact.

**▸ Beispiele**

- **Matching-Beispiel** (S-TIER, #1A8754): `TORO L3` + `MURO L3` — Elite Synergy. Perfekte Balance zwischen Druck und Absicherung.
- **Counter-Beispiel** (A-TIER, #3498DB): `TORO L3` vs `MURO L3` — Spannungsreiches Duell. Power gegen Geduld, beide Stile fordern sich auf höchstem Niveau.
- **Mirror-Beispiel** (B-TIER, #F39C12): `TORO L3` + `TORO L3` — Hohes Risiko. Doppelter Druck, doppelte Power — aber mehr Fehlerpotenzial und weniger Absicherung.

**▸ So funktioniert RITMO DNA**

1. **Quiz machen** — Finde deinen primären und sekundären Spielstil.  
2. **Level wählen** — Wähle dein aktuelles Spielniveau realistisch aus.  
3. **Match finden** — RITMO DNA berechnet die besten Partner und deine härtesten Gegner.  
4. **Spielen** — Verstehe die Dynamik. Nutze eure Chemie. Gewinne mit deinem Rhythmus.

#### 02 · Spielstile

*Gruppe:* Dein Spiel · *Vorspann:* „Die sieben Padel-Typen“ · id `spielstile`

Eigene Unterseite (journey-spielstile), blaettert nicht mit. Inhalte: styles.json.

#### 03 · Schlagarten

*Gruppe:* Technik · *Vorspann:* „Körperhaltung & Treffpunkt der wichtigsten Schläge“ · id `glossar` · Komponente `RulesGlossar` (src/App.jsx:21819) · Szene: keine

*[Liste aus `shots` — Daten siehe unten]*

**▸ Weitere Begriffe**

> **Por 3** — Smash, der nach dem Aufspringen über die Seitenwand aus dem Platz fliegt — kaum noch zu holen.

> **Por 4** — Smash, der nach dem Aufspringen über die Rückwand aus dem Platz fliegt.

> **Bajada** — Angriffsschlag auf einen Ball, der hoch von der Rückwand zurückkommt.

> **Contrapared** — Du spielst den Ball gegen die eigene Wand, damit er von dort übers Netz geht — die Notlösung, wenn er an dir vorbei ist.

> **Doble Pared** — Der Ball trifft nach dem Aufspringen zwei Wände, etwa Rück- und Seitenwand, und bleibt im Spiel.

> **Salida** — Ein Ball, der von der Wand zurückkommt und dann gespielt wird.

#### 04 · Schlagwahl

*Gruppe:* Technik · *Vorspann:* „Wann welche Schlagart?“ · id `schlagwahl` · Komponente `JourneySchlagwahl` (src/App.jsx:22715) · Szene: `SceneShotChoice`

**▸ Faustregel**

Ballhöhe entscheidet: **Hoch = aggressiv**, **Mitte = Aufbau**, **Tief = Kontrolle**.

**▸ Hoch (über Schulter)**

- Nah am Netz → Smash / Remate
- Hinten am Court → Bandeja (Kontrolle statt Power)
- Mittlere Position → Víbora (Slice mit Biss)

**▸ Mitte (Brust- bis Hüfthöhe)**

- Am Netz → Volea (kompakter Punch)
- Grundlinie → Drive mit Topspin
- Gegen Netz-Spieler → Chiquita (weich, knapp übers Netz)

**▸ Tief (unterhalb Hüfte)**

- Globo (Lob) → Gegner zurück zwingen, Druck rausnehmen
- Flacher Drive → Verteidigung, Reset
- Nach Wand-Rückprall → ruhig spielen, nichts erzwingen

**▸ Tipp**

Wenn unsicher: nicht den schwersten Schlag wählen, sondern den, der dich am Ball-Tausch hält. 90% der Punkte werden durch Fehler entschieden, nicht durch Winner.

#### 05 · Aufschlag-Taktik

*Gruppe:* Taktik · *Vorspann:* „Wohin aufschlagen — und warum“ · id `angaben` · Komponente `JourneyAngaben` (src/App.jsx:22626) · Szene: `SceneServe` ({"targets":true})

Die Regeln — aufspringen lassen, unter Hüfthöhe, diagonal — stehen im Regelwerk unter „Aufschlag“. Hier geht es darum, wohin.

**▸ Drei Ziele**

> **T-Linie** — An die Mittellinie: kurzer Winkel, der Return kommt meist durch die Mitte — dort steht dein Partner am Netz.

> **Körper** — Direkt auf den Rückschläger: er muss ausweichen und hat keinen freien Schwung.

> **Außen** — Richtung Seitenglas: zieht den Rückschläger aus dem Platz und öffnet die Mitte.

**▸ Strategie**

- Variation in Effet & Tempo schlägt rohe Power
- T-Aufschlag (an die Mittellinie) holt Returner aus der Komfortzone
- Kurzer, niedriger Slice zwingt zum Vorrücken
- Aufschlag auf den Körper neutralisiert Vorhand und Rückhand

**▸ Tipp**

Beim ersten Versuch ruhig riskanter spielen — der zweite muss "nur" rein. Genau wie Tennis: ein zweiter Aufschlag, der nicht angegriffen wird, ist Gold wert.

#### 06 · Aufstellungen

*Gruppe:* Taktik · *Vorspann:* „Netz, Hinten, Verteidigung, Angriff“ · id `aufstellungen` · Komponente `JourneyAufstellungen` (src/App.jsx:22653) · Szene: `SceneFormation`

**▸ Grundregel**

Einer am Netz, einer hinten. Diese diagonale Aufstellung deckt den meisten Court ab.

**▸ Phasen**

- Aufschlag: Aufschläger hinten, Partner am Netz
- Return: Returner hinten, Partner am Netz
- Angriff: BEIDE am Netz nach gutem Schlag
- Verteidigung: BEIDE hinten wenn Gegner attackiert

**▸ Tipps**

- Nie beide gleichzeitig zurück — außer in echter Verteidigung
- Nie beide gleichzeitig vor — außer nach gutem Angriff
- Lücke zwischen euch schließen: ein leichter Diagonal-Versatz
- Wer den Ball spielt, kommunizieren (laut "MEIN!")

**▸ Faustregel**

Das Netz-Spiel gewinnt. Wer am Netz steht, hat den Winkel-Vorteil. Aber niemals blind vorrücken — erst nach einem Schlag, der den Gegner unter Druck setzt.

#### 07 · Hand-Seiten

*Gruppe:* Taktik · *Vorspann:* „Links-/Rechtshänder am Court“ · id `haende` · Komponente `JourneyHaende` (src/App.jsx:22684) · Szene: `SceneHands`

**▸ Klassische Regel**

Die stärkere Vorhand zeigt zur Mitte. Dort kommen die meisten Bälle — Mitte ist der wichtigste Bereich.

**▸ Rechtshänder + Rechtshänder**

- Spieler 1 (stärker): links — Vorhand zur Mitte
- Spieler 2: rechts
- Die Mitte wird mit zwei Vorhänden gedeckt — gut
- Beide Rückhände stehen außen — schwächere Außen-Abdeckung

**▸ Rechtshand + Linkshand — die "Padel-Aufstellung"**

- Rechtshänder: links, Linkshänder: rechts
- BEIDE Vorhände decken die Mitte
- Beide Rückhände decken die Außenseite (zu den Wänden)
- Gilt in der Padel-Welt als optimale Paarung

**▸ Wer steht wo?**

Die "Ad-Seite" (links beim Rechtshänder) entscheidet die wichtigen Punkte — Einstand, Vorteil, Match-Point. Dort gehört der stärkere/erfahrenere Spieler hin.

#### 08 · Schläger

*Gruppe:* Ausrüstung · *Vorspann:* „Rund, Tropfen, Diamant — welcher passt“ · id `schlaeger` · Komponente `JourneySchlaeger` (src/App.jsx:22794) · Szene: `SceneRacket`

**▸ Drei Hauptformen**

*[Komponente `RacketShapes` (src/App.jsx:22804)]*

> **Rund** — Größter Sweet Spot, mittig — die meiste Kontrolle. Ideal für Einsteiger und defensives Spiel.

> **Tropfen** — Sweet Spot oben-mittig, Power und Kontrolle im Gleichgewicht. Die Wahl der Allrounder.

> **Diamant** — Sweet Spot weit oben, kopflastig — die meiste Power. Für Fortgeschrittene, die vom Netz aus abschließen.

**▸ Gewicht**

- Männer: 360-380 g
- Frauen: 340-365 g
- Schwerer = mehr Power, weniger Wendigkeit
- Leichter = mehr Spielgefühl, weniger Power

**▸ Core (Kern)**

- EVA-Soft → Komfort & Kontrolle, gut für Gelenke
- EVA-Hard → mehr Power & Direktheit, härter zum Arm
- Foam → sehr weich, Anfänger-Komfort

**▸ Oberfläche & Löcher**

- Glatt → mehr Power, weniger Spin
- Rauh (Sand-Coating) → mehr Spin, weniger Power
- Mehr Löcher → leichter, weniger stabil
- Weniger Löcher → stabiler, schwerer

**▸ Tipp**

Anfänger sollten mit RUND + WEICH + LEICHT starten. Erst wenn die Technik sitzt, lohnt sich Diamant oder härtere Cores.

#### 09 · Bälle

*Gruppe:* Ausrüstung · *Vorspann:* „Tennis vs Padel — die Unterschiede“ · id `baelle` · Komponente `JourneyBaelle` (src/App.jsx:22834) · Szene: `SceneBalls`

**▸ Optisch fast gleich**

Beide gelb, beide mit Filz. Der Unterschied steckt innen: der Padel-Ball hat **weniger Innendruck** und ist eine Spur kleiner. Das macht ihn auf dem kleinen Platz langsamer und kontrollierbarer.

**▸ Die Vorgaben**

> **Durchmesser** — Padel 6,35–6,77 cm, Tennis 6,54–6,86 cm.

> **Gewicht** — Bei beiden 56–59,4 g.

> **Sprung** — Aus 2,54 m fallen gelassen: Padel 1,35–1,45 m, Tennis 1,35–1,47 m — fast gleich, wie die Szene oben zeigt.

**▸ Warum das zählt**

- Ein Tennisball ist auf dem Padel-Court zu schnell und kommt zu hoch von der Wand
- Mit der Zeit verliert jeder Ball Druck — er springt dann flacher und stirbt an der Wand
- Springt ein Ball merklich tiefer als die anderen: aussortieren, nicht weiterspielen

**Schlagarten-Daten** (`bibel.json → data.shots`):

| id | Titel | Zeichnung(en) | Beschreibung | Haltung |
|---|---|---|---|---|
| `smash` | Smash / Remate | `smash.svg` | Kraftvoller Schlag aus der Luft. Treffpunkt direkt über dem Kopf, Trajektorie steil nach unten. | Körper unter dem Ball, beide Arme hoch — der linke zielt zum Ball, der rechte schwingt voll aus. |
| `bandeja` | Bandeja | `bandeja.svg` | Defensiver Smash mit Slice. Gleitende, kontrollierte Bewegung — weniger Power, mehr Genauigkeit. | Treffpunkt rechts und oberhalb des Kopfes. Racketfläche flach, Schwung von hoch nach tief mit Seitenschnitt. |
| `vibora` | Víbora | `vibora.svg` | Kürzerer, schärferer Smash mit aggressivem Slice. Zwischen Bandeja und Smash — kontrolliert aber bissig. | Treffpunkt auf Schulterhöhe seitlich, Schlag mit gekürztem, schnellem Ausschwung. |
| `volea` | Volea | `volea-vorhand.svg`, `volea-rueckhand.svg` | Volley — Schlag aus der Luft, ohne Bodenkontakt. Klassischer Netz-Schlag. | Frontal zum Netz, kompakte Bewegung. Racket vor dem Körper, Schlag aus der Schulter, kurzer Punch. |
| `drive` | Drive | `drive-vorhand.svg`, `drive-rueckhand.svg` | Grundlinienschlag mit Topspin, gerade oder cross gespielt. Klassischer Aufbau- oder Druck-Schlag. | Seitlicher Stand, Racket weit zurück geführt, Treffpunkt auf Hüfthöhe, Schwung von tief nach hoch. |
| `globo` | Globo | `globo.svg` | Lob über die Gegner. Hoch und tief — zwingt das Gegner-Team zurück zur Grundlinie. | Tiefer Stand, Schläger unter dem Ball, weicher Schwung von tief nach hoch — der Ball muss fast vertikal nach oben. |
| `chiquita` | Chiquita | — (keine) | Kurzer, weicher Ball direkt hinters Netz. Technische Antwort auf Volleys am Netz. | Stand zentral, Racket leicht von oben nach unten geführt, weicher Touch ohne Schwung. |

**Schlägerformen** (`data.RACKET_SHAPES`, `data.RACKET_RATIO`):

| id | Name | Punkte | Seitenverhältnis (B/H) |
|---|---|---|---|
| `rund` | Rund | Größter Sweet Spot · Meiste Kontrolle · Einsteiger | 0.5680 |
| `tropfen` | Tropfen | Power & Kontrolle · Allrounder | 0.5503 |
| `diamant` | Diamant | Meiste Power · Sweet Spot oben · Fortgeschrittene | 0.5651 |

**RITMO-DNA-Tabellen** (`data.MATCHING_LEVELS`, `MATCH_TIERS`,
`PLAYER_LEVELS`):

**MATCHING_LEVELS**

| id | Name | Untertitel | Symbol | Farbe | Text |
|---|---|---|---|---|---|
| duo | Duo | Partner Matching | ⊕ | #3498DB | Stärken ergänzen, Schwächen ausgleichen. Für die perfekte Teamchemie. |
| mirror | Mirror | Spiegel Matching | ≡ | #E67E22 | Gleicher Stil, gleiche DNA. Hohe Identität, aber Risiko von Schwächen-Dopplung. |
| counter | Counter | Gegensatz Matching | ≠ | #9B59B6 | Stil-Konflikte verstehen und gezielt herausfordern. Der Clash der Archetypen. |

**MATCH_TIERS**

| id | Name | Untertitel | Sterne | Farbe | Text |
|---|---|---|---|---|---|
| S | S-TIER | Elite Synergy | 5 | #1A8754 | Perfekte Stilergänzung und ähnliches Spielniveau. |
| A | A-TIER | Starke Chemie | 4 | #3498DB | Sehr gute Kombination und kleiner Level-Unterschied. |
| B | B-TIER | Solides Match | 3 | #F39C12 | Spielbar, aber Anpassung und Kommunikation nötig. |
| C | C-TIER | Reibungs-Match | 2 | #E67E22 | Stil-Konflikte oder Levelreibung — mehr Aufwand, weniger Flow. |
| X | X-TIER | Chaos Mode | 1 | #9B59B6 | Bewusst wild und unvorhersehbar — für Spaß, Experimente und Events. |

**PLAYER_LEVELS**

| id | Label | Farbe | Text |
|---|---|---|---|
| L1 | Beginner | #7F8C8D | Grundlagen verstehen und erste Erfahrungen sammeln. |
| L2 | Fortgeschritten | #16A085 | Solide Technik, konstante Fortschritte und einfache Spielzüge. |
| L3 | Kompetitiv | #27AE60 | Sicheres Spiel, taktisches Denken und gezielte Schlagwahl. |
| L4 | Expert | #2980B9 | Hohe Konstanz, komplexe Taktik und kontrollierte Spielsituationen. |
| L5 | Master | #C0392B | Wettkampfniveau mit präziser Technik und mentaler Stärke. |
| L6 | Elite | #8E44AD | Spitzenamateur — antizipiert das Spiel, dominiert Rallyes. |
| L7 | Ikone | #F39C12 | Maximales Niveau — Padel als Kunst, Stil prägend für andere. |

### 3.5 Spielstile (`styles.json`)

Sieben Typen in `STYLE_ORDER`. Jeder Typ hat zwei Datensätze:

- **`PADEL_STYLES[id]`** (`src/padelStyles.js:10`) — Stammdaten fürs
  Profil und die Journey: `name`, `subtitle`, `tagline`, `desc` (Absatz),
  `kernwerte` (3), `strengths`/`weaknesses`/`shots`/`partners` (aus
  `STYLE_GUIDE` überschrieben), `persona`, `watchout`, `counter` (je
  ein Absatz, gelesen von der ausführlichen DNA-Seite
  `profile-ritmodna`), Farben `accent` (Akzent), `card` (dunkler
  Kartengrund), `text` (heller Text), `symbol` (Zeichen).
- **`STYLE_GUIDE[id]`** (`src/padelStyles.js:191`) — das Nachschlagewerk
  der Journey: `pos` (Spektrum, %), `scales` (4 Werte 0–100, Reihenfolge
  wie `STYLE_SCALES`), `side` (Seite für Rechtshänder), `typ`
  {`lead`, `text`, `strengths`, `weaknesses`, `shots`}, `mit` {`lead`,
  `text`, `tips` (3 × [Titel, Satz]), `partners` ([id, Begründung])},
  `gegen` {`lead`, `text`, `tips`}. `pos` und `scales` sind
  **redaktionell gesetzt**, keine Messung.
- `STYLE_IMAGES` (Poster-Dateinamen; Hysterica fehlt absichtlich),
  `MATCH_TIER_META` (S/A/B/C/X mit `label`, `sub`, `stars`, `color`) und
  `computeMatchTier(t1,t2)` (`src/padelStyles.js:458`): Chemie je Team
  2 = empfohlene Partner (in einer der beiden `partners`-Listen), 1 =
  verschieden, 0 = gleicher Stil; Summe beider Teams 4→S, 3→A, 2→B,
  1→C, 0→X; fehlt ein Stil → kein Tier.

Übersicht (Volltexte in `styles.json`):

| # | id | name | subtitle | tagline | kernwerte | accent / card / text | symbol | Poster | pos [x,y] | scales | side | Partner (STYLE_GUIDE.mit.partners) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `chico` | Chico / Chica | Der Allrounder | „Kann alles. Macht wenig falsch.“ | Balance, Anpassung, Konstanz | #C9943A / #2E1E08 / #FFF3D9 | ○ | chicochica.jpeg | 50, 46 | 50 / 30 / 45 / 45 | Beide Seiten, meist rechts | toro, fantasma |
| 2 | `toro` | Toro | Der Aggressor | „Druck ist meine Defensive.“ | Power, Dominanz, Entschlossenheit | #C0392B / #2A0808 / #FFE0DC | ▲ | toro.jpeg | 86, 60 | 90 / 80 / 65 / 90 | Links | muro, chico |
| 3 | `individuoso` | Individuoso | Der Stratege | „Ich gewinne den Punkt vor dem Schlag.“ | Strategie, Antizipation, Präzision | #2471A3 / #071828 / #D0E8FF | ■ | individuoso.jpeg | 38, 12 | 40 / 25 / 10 / 30 | Rechts | motor, toro |
| 4 | `muro` | Muro | Die Wand | „Du machst den Fehler.“ | Geduld, Widerstandskraft, Kontrolle | #1E8449 / #071A0E / #C8F0D8 | ⬡ | muro.jpeg | 12, 36 | 10 / 10 / 35 / 5 | Rechts | toro, hysterica |
| 5 | `fantasma` | Fantasma | Der Kreative | „Du weißt nie, was kommt.“ | Kreativität, Überraschung, Freiheit | #7D3C98 / #180828 / #EDD8FF | ● | fantasma.jpeg | 60, 78 | 65 / 85 / 80 / 60 | Links | muro, chico |
| 6 | `motor` | Motor | Der Dauerläufer | „Ich krieg noch einen Ball.“ | Ausdauer, Geschwindigkeit, Kampfgeist | #27AE60 / #071A10 / #C8FFE0 | ▶▶ | motor.jpeg | 26, 70 | 30 / 35 / 65 / 15 | Beide Seiten | individuoso, toro |
| 7 | `hysterica` | Hysterica | Pure Emotion | „Erst der Puls, dann der Punkt.“ | Emotion, Momentum, Energie | #D81E5B / #2A0614 / #FFDCEA | ♥ | — (Karton) | 84, 88 | 75 / 75 / 95 / 70 | Links | muro, individuoso |

### 3.6 Das Spielstil-Quiz (`quiz.json`)

Vier Fragen, je sieben Antworten. **Gewichtung:** jede Antwort ist genau
eine Stimme für ihren Buchstaben; der Buchstabe bestimmt den Typ
(`a`→chico, `b`→toro, `c`→individuoso, `d`→muro, `e`→fantasma,
`f`→motor, `g`→hysterica). Auswertung `computeStyle(qa)`
(`src/padelStyles.js:389`): meiste Stimmen gewinnt, bei Gleichstand der
**frühere** Buchstabe (stabile Sortierung). `computeStyles(qa)`
(`:403`) liefert zusätzlich `secondary` = zweitmeiste Stimmen mit
mindestens einer Stimme, sonst `nil`. Gespeichert werden die Antworten
als `profile.quizAnswers = {q1:"a", …}` (siehe 02). Wo das Quiz läuft
(Onboarding-Kapitel), steht in 06a.

**q1 · Was fühlt sich für dich am besten an?**

- `a` → chico: Ein solides, fehlerfreies Match
- `b` → toro: Den Punkt mit Power beenden
- `c` → individuoso: Den Gegner taktisch ausspielen
- `d` → muro: Alles verteidigen, bis der Fehler kommt
- `e` → fantasma: Mit etwas Unerwartetem überraschen
- `f` → motor: Jeden Ball noch erreichen
- `g` → hysterica: Auf der Emotionswelle surfen

**q2 · Deine größte Stärke?**

- `a` → chico: Vielseitigkeit
- `b` → toro: Dominanz
- `c` → individuoso: Spielintelligenz
- `d` → muro: Geduld
- `e` → fantasma: Kreativität
- `f` → motor: Ausdauer
- `g` → hysterica: Leidenschaft

**q3 · Wie gewinnst du am liebsten?**

- `a` → chico: Konstanz
- `b` → toro: Druck
- `c` → individuoso: Strategie
- `d` → muro: Fehler des Gegners
- `e` → fantasma: Überraschung
- `f` → motor: Längere Rallyes
- `g` → hysterica: Momentum

**q4 · Dein größtes Risiko?**

- `a` → chico: Zu vorsichtig
- `b` → toro: Zu aggressiv
- `c` → individuoso: Zu kompliziert
- `d` → muro: Zu passiv
- `e` → fantasma: Zu verspielt
- `f` → motor: Zu laufintensiv
- `g` → hysterica: Zu emotional

### 3.7 Skill-Stufen (`skills.json`)

Text der Skill-Karte auf der RITMO-DNA-Seite des Profils, Schlüssel =
`getLevelTier(level)` aus `src/levels.js` (siehe 03).

| Tier | Label | Text |
|---|---|---|
| L1 | Beginner | Du bist dabei, die Grundlagen zu verstehen und sammelst erste Erfahrungen. |
| L2 | Fortgeschritten | Du hast eine solide Technik, machst konstante Fortschritte und beherrschst einfache Spielzüge. |
| L3 | Kompetitiv | Du hast ein sicheres Spiel, beherrschst das taktische Denken und hast eine gezielte Schlagwahl, du identifizierst dich mit deinem Spielstil. |
| L4 | Expert | Du besitzt eine hohe Konstanz, hast komplexe Taktiken drauf und kontrollierst Spielsituationen. Die Gegner begegnen dir mit Respekt. |
| L5 | Master | Du hast Wettkampfniveau mit sehr präziser Technik und hast nun auch die richtige mentale Stärke. |
| L6 | Elite | Spitzensportler — du antizipierst das Spiel, dominierst Rallyes und es macht einfach richtig Laune, dir zuzuschauen. |
| L7 | Ikone | Maximales Niveau erreicht — Bei dir ist Padel Kunst, dein Stil ist prägend für andere. |

Achtung: Die Journey-Tabelle `PLAYER_LEVELS` (3.4) hat dieselben Labels,
aber **kürzere** Texte. Beide sind Inhalt, beide übernehmen.

### 3.8 App-FAQ (`faq.json`)

**Turniere & Formate**

- **Was ist der Unterschied zwischen Americano und Mexicano?**  
  Americano lost jede Runde neue Partner aus, Punkte zählen für jeden einzeln. Mexicano paart ab Runde 2 nach Tabellenstand (1+4 gegen 2+3) — enger, fairer, spannender.
- **Was bekommt, wer eine Runde aussetzt?**  
  Das legst du beim Turnier fest (Schritt „Runden & Regeln“): den gerundeten Mittelwert der Runde, eine feste Punktzahl oder gar nichts. Gezählt wird die Pause in der Tabelle in jedem Fall.
- **Was sind Schnellstarts?**  
  Deine festen Formate als Karte — Name, Format, Spieler, Courts, Rundendauer. Du findest sie unter Turnier, antippen startet, der Stift ändert.
- **Kann ich ein Turnier als Entwurf speichern?**  
  Ja — im Turnier-Setup auf das Lesezeichen-Symbol tippen. Der Entwurf erscheint unter Live → Entwürfe und lässt sich jederzeit weiterbearbeiten und starten.
- **Wie verfolgen Mitspieler das Turnier auf ihrem Handy?**  
  Im laufenden Turnier das Werkzeug-Fach öffnen und „Live teilen“ wählen. Mitspieler scannen den QR-Code oder geben die PIN unter Turnier → Turnier beitreten ein und wählen ihren Namen.

**Bedienung**

- **Wie ändere ich den Timer-Klingelton?**  
  Einstellungen → Steuerung → Timer-Klingelton. Antippen zum Vorhören, auswählen zum Setzen — gilt für alle Timer in der App.
- **Wie verbinde ich einen Smart Ring oder Presenter?**  
  Gerät per Bluetooth mit dem Smartphone koppeln, dann Einstellungen → Steuerung → Score-Gerät wählen. Der Eingabe-Tester zeigt live, welche Tasten ankommen.
- **Funktioniert RITMO ohne Internet?**  
  Matches und Turniere laufen komplett offline auf deinem Gerät. „Live teilen“ und der Profil-Sync brauchen eine Verbindung.
- **Kann ich das Design ändern?**  
  RITMO hat ein Erscheinungsbild: Liquid Glass. Unter Einstellungen → Anpassung schaltest du den Tablet-Modus für große Bildschirme ein.
- **Wie ändere ich den Hintergrund meines Profils?**  
  Im Profil auf dein Profilbild tippen → Hintergrund ändern. Zur Wahl stehen das Foto der Startseite und mehrere Verläufe mit Korn; der Hintergrund gilt auch für RITMO DNA, Match-Verlauf und Über mich.

**Konto & Daten**

- **Wer sieht mein Profil und meine Statistiken?**  
  In der App nur du. Spielersuche und fremde Profile gibt es derzeit nicht — sie kommen später neu.
- **Kann ich meine Daten herunterladen?**  
  Ja: Einstellungen → Privatsphäre → Meine Daten exportieren. Du bekommst dein Profil und alle lokal gespeicherten Einstellungen als Datei.
- **Wie lösche ich mein Konto?**  
  Einstellungen → Privatsphäre → Konto und Daten löschen. Dort siehst du vorab, welche Daten entfernt werden (DSGVO-konform).

### 3.9 Rechtstexte (`legal.json`, `src/legal.js`)

- `STAND` = „August 2026“ (Stand der Texte, wird angezeigt).
- `OPERATOR` — Betreiberangaben nach § 5 DDG. **Platzhalter in eckigen
  Klammern** (`name`, `street`, `city`), leere optionale Felder
  (`legalForm`, `phone`, `represented`, `register`, `vatId`), `email`
  `hallo@ritmopadel.de`, `country` Deutschland. **Vor dem Launch
  ausfüllen** — ohne sie ist das Impressum unvollständig. Eine Liste
  `PROCESSORS` gibt es im aktuellen Stand nicht mehr: der Abschnitt
  „Empfänger“ nennt bewusst nur Kategorien (Art. 13 Abs. 1 lit. e DSGVO).
- `LEGAL_SECTIONS` — fünf Abschnitte `{id, title, sub, blocks}`:
  `impressum` (Impressum, 9 Blöcke), `datenschutz`
  (Datenschutzerklärung, 32), `nutzung` (Nutzungsbedingungen, 12),
  `haftung` (Haftung und Urheberrecht, 9), `lizenzen` (Verwendete
  Software, 3). Blocktypen: `{h}` Zwischenüberschrift, `{p}` Absatz,
  `{ul}` Liste, `{kv}` Schlüssel-Wert-Zeilen (`[[Schlüssel, Wert], …]`).
- Der Impressum-Abschnitt ist im Web aus `OPERATOR` **zusammengesetzt**
  (Anschrift, Kontakt, optionale Zeilen nur wenn gefüllt). Im JSON
  stehen die Platzhalter schon eingesetzt. In Swift den Impressum-Teil
  besser aus `OPERATOR` neu bauen (gleiche Logik:
  `src/legal.js:24–74`).
- Gerendert von `SettingsRechtliches` (`src/App.jsx:17109`), siehe 06a.
- **Für iOS anpassen** (nicht einfach kopieren): Datenschutz spricht von
  „localStorage“/Browser und Service Worker — auf iOS sind es
  UserDefaults/Dateien; App-Store-Datenschutzangaben (Privacy
  Nutrition Label, `PrivacyInfo.xcprivacy`) kommen dazu. Die
  Lizenzliste (`lizenzen`) nennt React, Tesseract.js, qr-scanner usw.
  — sie muss die tatsächlich in der iOS-App verwendete Software
  aufzählen (z. B. supabase-swift, Space Grotesk, Libre Caslon). Die
  Texte sind ausdrücklich kein Rechtsrat (Dateikopf).

### 3.10 Update-Newsletter (`whatsnew.json`, `src/whatsNew.js`)

**Format** einer Ausgabe in `RELEASES`:

```json
{ "id": "2026-09-schnellstarts", "kicker": "Neu in RITMO",
  "title": "Zwei Dinge, die Zeit sparen",
  "slides": [ { "img": "whatsnew/qs-home.jpg", "ratio": "366 / 248",
                "title": "Deine Runde, ein Tipp",
                "text": "Leg deine festen Formate als Karte an: …",
                "spots": [ {"x": 51.4, "y": 27.8, "label": "Ändern", "side": "left"},
                           {"x": 79.2, "y": 36, "label": "Neu"} ] } ] }
```

- `ratio` = Seitenverhältnis **des Bildausschnitts**; die Marken
  (`spots`) sind Prozent des Bildes, `side` optional (`left`).
- **Logik** (`unseenRelease(seen)`, `src/whatsNew.js:66`): die neueste
  Ausgabe mit `id`, die nicht in `seen` steht und Folien hat. `seen` =
  `ritmo_whatsnew` (Array von ids). **Erster Start** (kein Profil
  gespeichert): alle vorhandenen ids werden still als gesehen
  eingetragen (`src/App.jsx:23230`). Gezeigt wird **nur auf Home**
  (`src/App.jsx:23870`, `WhatsNewSheet` `:4613`); Schließen (auch ✕)
  hakt ab.
- **Regeln für neue Ausgaben** (aus dem Dateikopf): ein Bild, ein
  Gedanke; Titel höchstens vier Wörter, Text ein Satz (höchstens zwei
  Zeilen auf 390 pt); aus Sicht des Nutzers; keine Versionsnummern,
  Dateinamen, Schalter, die im Bild nicht vorkommen; höchstens zwei
  Marken je Bild, **auf der Sache, nicht auf ihrer Beschriftung**;
  Bilder sind Ausschnitte der echten App (JPEG, je deutlich unter
  100 kB).
- **iOS:** Die vorhandene Ausgabe beschreibt Web-Funktionen mit
  Web-Screenshots. Für die iOS-App eigene Ausgaben mit iOS-Screenshots
  anlegen; der Mechanismus bleibt gleich. Beim ersten Start der
  iOS-App (kein Profil) wird ohnehin alles still abgehakt.

### 3.11 Events (`events.json`, `src/events.js`)

```json
{ "id": "2026-08-24-padelhaus", "date": "2026-08-24", "from": "18:00", "to": "20:00",
  "format": "Americano", "mode": "Mixed", "venue": "Padel Haus Großmehring",
  "maps": "Padel Haus Großmehring" }
```

- Von Hand gepflegt; Reihenfolge egal. Gezeigt werden nur **kommende**
  Events (`eventEnd ≥ jetzt`), sortiert nach Beginn, auf Home höchstens
  drei.
- Zeiten sind **Ortszeit** (nicht UTC): `Date(y, m-1, d, h, min)` —
  in Swift `DateComponents` mit `Calendar.current`.
- `eventLabel`: `day` = „24.8“, `month` = „August 2026“ (deutsche
  Monatsnamen), `line` = „Americano | Mixed | Padel Haus Großmehring“.
- `eventMapsUrl`: `https://www.google.com/maps/search/?api=1&query=<maps oder venue>`
  (iOS: alternativ Apple Maps `maps://?q=`).
- `eventIcs`: VCALENDAR mit floating time (ohne Zeitzone),
  `UID:<id>@ritmo`, `SUMMARY:RITMO <format>`, `DESCRIPTION:<line>`,
  `LOCATION:<venue>`. iOS: besser `EventKitUI`
  (`EKEventEditViewController`) mit denselben Werten.
- Das Beispiel-Event liegt in der Vergangenheit (24.08.2026) und
  erscheint daher nicht mehr.

### 3.12 Profil-Hintergründe (`wallpapers.json`, `src/wallpapers.js`)

| id | Name | Unterzeile | Korn | Hintergrund (CSS) |
|---|---|---|---|---|
| `foto` | Foto | Standard · die Startseite | 0 | Foto der Startseite (`home-bg.jpg`) |
| `glut` | Glut | Verlauf · Korn | 0.38 | `radial-gradient(120% 70% at 30% 110%,#ff7a1a 0%,#a8360c 28%,#2a0d06 58%,#0b0b0c 80%)` |
| `nightcourt` | Night Court | Verlauf · Korn | 0.32 | `radial-gradient(90% 60% at 80% 0%,#2f5bff 0%,#13256e 35%,#070b1f 75%),#070b1f` |
| `rasen` | Kunstrasen | Verlauf · Korn | 0.34 | `linear-gradient(200deg,#1f7a5a 0%,#0e3a2c 45%,#06120e 100%)` |
| `abendrot` | Abendrot | Verlauf · Korn | 0.36 | `radial-gradient(80% 55% at 85% 15%,#ff8a3d 0%,transparent 60%),radial-gradient(90% 70% at 10% 60%,#7a2a6b 0%,transparent 65%),linear-gradient(180deg,#2a1033,#0d0710)` |
| `graphit` | Graphit | Nur Korn | 0.45 | `linear-gradient(180deg,#2a2b2e,#141416 60%,#0b0b0c)` |
| `sand` | Sandplatz | Verlauf · Korn | 0.4 | `radial-gradient(100% 60% at 50% 0%,#c98a4a 0%,#7a4a22 40%,#25150a 80%)` |
| `flutlicht` | Flutlicht | Verlauf · Korn | 0.3 | `radial-gradient(60% 40% at 50% -5%,rgba(255,255,255,.55) 0%,rgba(190,215,255,.18) 35%,transparent 70%),linear-gradient(180deg,#151a24,#08090c)` |

- `foto` ist Standard. Alle Verläufe sind dunkel genug für weiße Schrift
  und Glas. `grain` = Deckkraft des Korns.
- **Korn** (`GRAIN_URL`): SVG-Rauschen (`feTurbulence fractalNoise`,
  `baseFrequency .85`, 3 Oktaven, Kachel 240 px), Mischmodus `overlay`.
  iOS: eine vorberechnete 240×240-Rausch-PNG (oder
  `CIFilter.randomGenerator()` einmal gerendert) als Kachel,
  `.blendMode(.overlay).opacity(grain)`.
- CSS-Verläufe nach SwiftUI (Näherung, `EllipticalGradient` für
  `radial-gradient(B% H% at X% Y%, …)` mit `center: UnitPoint(X, Y)`,
  `LinearGradient` für `linear-gradient(Wdeg, …)`; 180° = oben → unten,
  200° = oben rechts → unten links). Mehrere Ebenen (Abendrot,
  Flutlicht) als `ZStack`, unterste Ebene zuerst.

### 3.13 Turnier-Titelbilder (`covers.json`)

`COVERS` = `journeyhero.jpeg`, `home-bg.jpg`, `regelwerkhero.jpeg`,
`splash-intro-poster.jpg` (mitgelieferte Motive). `tourney.cover` ist
entweder einer dieser Namen oder ein eigenes Foto als JPEG-Data-URL,
verkleinert auf `COVER_MAX` = 800 px. `coverSrc()` akzeptiert nur diese
beiden Formen, alles andere wird verworfen (ein gespeicherter Datensatz
ist keine vertrauenswürdige Quelle). Auf iOS: Motiv-Namen auf
Asset-Namen abbilden, eigene Fotos als JPEG-Datei neben dem Turnier
speichern (siehe 02).

### 3.14 Formate und Sieger-Sprüche (`formats.json`)

`FORMATS` (Name, Kurztext, `team`, `groups`, `online`) und
`FORMAT_RULES` (je Format Paare `[Begriff, Satz]`) speisen sowohl den
Info-Aufklapper im Turnier-Konfigurator als auch das Bibel-Kapitel
„Weitere Formate“ — **eine Quelle für beide**. `WIN_LINES` sind die
Sprüche unter dem Siegernamen (`{n}` = Name); gewählt per Hash der
Turnier-id (`winLine`, `src/tournament.js:1009`), damit App und PDF
denselben Spruch zeigen. Details zur Logik in 03.

---

## 4. Szenen (2D) — `src/scenes.jsx`

### 4.1 Prinzip: jede Szene ist eine Funktion der Zeit

Statt vieler CSS-Keyframes ist jede Szene eine **reine Funktion von `t`
(Sekunden)**. Was wo steht, wird je Bild ausgerechnet. Das ist direkt
übertragbar auf SwiftUI `TimelineView(.animation)` + `Canvas`.

Zeitbausteine (`src/scenes.jsx:27–39`):

```js
ez.lin  = u => u
ez.io   = u => u<.5 ? 4u³ : 1 − (−2u+2)³/2        // Standard
ez.out  = u => 1 − (1−u)⁴
ez.in   = u => u³
ez.back = u => 1 + 2,5(u−1)³ + 1,5(u−1)²           // Überschwingen
seg(t, a, b, e=ez.io) = e(clamp((t−a)/(b−a), 0, 1))  // Einsatz 0…1 zwischen a und b
lerp(a, b, u) = a + (b−a)·u
win(t, a, b, f=.3) = min(seg(t,a,a+f,ez.out), 1 − seg(t,b−f,b,ez.in))   // ein – halten – aus
```

**Uhr** `useSceneClock(dur, {loop=true, still})` (`src/scenes.jsx:41`):

- läuft nur, **solange die Szene im Bild ist** (IntersectionObserver,
  Schwelle 20 %); außerhalb hält sie an und setzt später an derselben
  Stelle fort;
- `loop` → `t = verstrichene Zeit mod dur`; ohne `loop` bleibt sie bei
  `dur` stehen (Court-Szene: baut sich einmal auf);
- bei **Bewegung reduzieren** steht ein Standbild: `t = still` (bzw. 0
  bzw. `dur` ohne Loop).

`useInView()` (`:66`) meldet einmalig „sichtbar geworden“ (Schwelle
30 %) — für die Einzüge der Strichzeichnungen.

### 4.2 Maßstab und Koordinaten

- Bühne = SVG mit eigener `viewBox` (Einheiten), Breite 100 %, höchstens
  **340 pt**, Höhe aus dem Seitenverhältnis (`Stage`, `:82`).
- **1 m = 9 Einheiten** (`K`). Court 10 × 20 m im Hochformat: x 0…10
  links → rechts, y 0 (ferne Rückwand) … 20 (nahe Rückwand), Netz bei
  y = 10. `SL = 10 − 6,95 = 3,05` = Aufschlaglinie von der Rückwand aus
  gemessen, also **6,95 m vom Netz** (FIP).
- Umrechnung: `X(x) = ox + x·K`, `Y(y) = oy + y·K`; `at(ox,oy)` macht
  aus Metern Bühnen-Koordinaten.
- **Ball in der Höhe:** `fly(a, b, u, h, z0, z1)` = Bodenpunkt linear
  von a nach b, Höhe `z = lerp(z0,z1,u) + 4·h·u·(1−u)` (Parabel mit
  Scheitel h). Gezeichnet wird ein Schatten am Bodenpunkt und der Ball
  um `z·K·0,55` nach oben versetzt — so liest man Höhe ohne
  Seitenansicht.
- **Bögen der Spieler:** `glide(a, b, u, bend)` = quadratische
  Bézierkurve, Kontrollpunkt um `bend` Einheiten senkrecht zur
  Verbindung versetzt.

### 4.3 Bausteine

| Baustein | Quelle | Darstellung |
|---|---|---|
| `Draw` | `:91` | Linie, die sich zeichnet: `pathLength=1`, Strichmuster 1, Versatz `1−u`. Runde Enden. |
| `Court` | `:100` | Court von oben. `draw` 0…1 lässt ihn entstehen: Außenlinie `seg(draw,0,.45)`, Netz (orange 1,6) `.3–.65`, Aufschlaglinien (.8, 60 %) `.5–.85`, Mittellinie `.68–1`. Glasstücke 2,4 Einheiten außerhalb: beide Rückwände und je 4 m an den Seitenenden (Strich 1,8, 42 %); `walls` zeichnet sie gestaffelt (`i·.08`). `glassHi` = Index eines Glasstücks, das orange (2,6) leuchtet (0 = ferne Rückwand, 1 = nahe). Gitter als feine Schrägstriche zwischen y 4 und 16 (`mesh`). Fläche Weiß 3,5 %. `half` = nur die nahe Hälfte. |
| `Orb` | `:142` | Spieler: Schattenellipse, Kreis r 6,2 (Weiß 8 %, Kontur 1,2 in Teamfarbe: `a` orange, `b` blau, `x` grau `T.t3`), optional `ring` (r+2,6), Nummer/Buchstabe Space Grotesk 600, Größe r·1,15. |
| `Ball` | `:159` | Schatten (rx 2,6, ry 1,1, Deckkraft `.4·max(.25, 1−z/2,5)`), Ball `--ball` = `#D8F23B`, r `2,6 + z·0,25`; Schweif aus früheren Punkten (kleiner, blasser). |
| `Ripple` | `:177` | Aufprall-Ring: Ellipse wächst (rx `2+u·9`, ry ×0,45), Strich und Deckkraft fallen mit `1−u`. |
| `Tag` | `:184` | Beschriftung, die 4 Einheiten aufsteigt und einblendet (Space Grotesk 600 oder Antiqua kursiv mit `serif`). |
| `Kicker` | `:192` | Ressort-Zeile in Centauri 5,6, Laufweite 1,6, `T.t3`. Nur kurze Wörter (≤ ~14 Zeichen). |
| `Steps` | `:207` | Schrittleiste unter einer Szene: je Schritt Balken 1,6 hoch (aktiv/erledigt orange) + Label 5,8 pt; aktiv voll, erledigt 75 %, offen 38 %. |
| `MiniCourt` | `:428` | Kleiner Court 36 × 64 (Hochformat) für Format-Szenen, Netz orange quer, zwei Aufschlaglinien, optional Kicker-Label darüber. Sitzplätze `seat(cx,cy,i)`: i 0/1 = nahes Team (y 76 %), 2/3 = fernes Team (y 24 %), x 28 % / 72 %. |

Farben nur über Tokens (`T.o`, `T.blue`, `T.t1/t2/t3`, `T.r` für
Fehler, `--ball`).

### 4.4 SwiftUI-Vorlage

```swift
/// Uhr wie useSceneClock: läuft nur sichtbar, hält sonst an.
@Observable final class SceneClock {
    let duration: Double; let loop: Bool; let still: Double?
    private var base = 0.0, start: Date? = nil
    init(_ d: Double, loop: Bool = true, still: Double? = nil) { duration = d; self.loop = loop; self.still = still }
    func play(now: Date = .now) { if start == nil { start = now } }
    func pause(now: Date = .now) { if let s = start { base += now.timeIntervalSince(s); start = nil } }
    func t(at now: Date, reduceMotion: Bool) -> Double {
        if reduceMotion { return still ?? (loop ? 0 : duration) }
        let e = base + (start.map { now.timeIntervalSince($0) } ?? 0)
        return loop ? e.truncatingRemainder(dividingBy: duration) : min(e, duration)
    }
}

struct SceneStage<Content: View>: View {           // ≙ Stage
    let viewBox: CGSize                              // z. B. 160 × 222
    @ViewBuilder var content: Content
    var body: some View { content.aspectRatio(viewBox, contentMode: .fit).frame(maxWidth: 340) }
}

struct CourtScene: View {                            // ≙ SceneCourt
    @State private var clock = SceneClock(5.6, loop: false)
    @Environment(\.accessibilityReduceMotion) private var reduce
    var body: some View {
        SceneStage(viewBox: CGSize(width: 160, height: 222)) {
            TimelineView(.animation(paused: false)) { ctx in
                let t = clock.t(at: ctx.date, reduceMotion: reduce)
                Canvas { g, size in
                    let s = size.width / 160               // Einheiten → Punkte
                    g.scaleBy(x: s, y: s)
                    drawCourt(&g, ox: 34, oy: 18, draw: seg(t, 0, 1.9, .lin), walls: seg(t, 3.2, 4.6))
                    // … Maße, Tags wie in 4.5
                }
            }
        }
        .onAppear { clock.play() }.onDisappear { clock.pause() }
        .accessibilityElement().accessibilityLabel("Padel-Court von oben, 20 mal 10 Meter")
    }
}
```

- Sichtbarkeit: `onAppear`/`onDisappear` reichen in einer `ScrollView`
  nicht ganz (Lazy-Container). Genauer: `.onScrollVisibilityChange`
  (iOS 18) bzw. `GeometryReader` gegen den Bildschirm prüfen. Im
  Blätterer laufen Nachbarseiten mit — im Web hält die Uhr dort an,
  weil der Observer sie außerhalb des Bildes sieht.
- `TimelineView` nur ticken lassen, wenn sichtbar (`paused:`), sonst
  kostet jede Szene Akku.
- Text im Canvas: `g.draw(Text(…).font(…), at:)`; Centauri/Space Grotesk
  als eingebundene Fonts.
- Gestrichelte Linien: `StrokeStyle(dash:)`; „sich zeichnende“ Linie:
  `Path.trimmedPath(from: 0, to: u)`.
- **Bedienungshilfen**: das `aria-label` jeder Bühne (in 4.5 als
  „Label“) als `accessibilityLabel`.

### 4.5 Choreografie je Szene

Zeiten in Sekunden, Koordinaten in Metern (Court) bzw. Einheiten
(Bühne). „Fenster a–b“ = `win(t,a,b)`.

**SceneCourt** (`src/scenes.jsx:230`) — Regelwerk „Court & Ausrüstung“.
Bühne 160 × 222, Court bei (34, 18). Dauer **5,6, einmal** (kein Loop).
Label „Padel-Court von oben, 20 mal 10 Meter“.
- 0–1,9 Court zeichnet sich (`draw` linear): Außenlinie 0–0,86, Netz
  0,57–1,24, Aufschlaglinien 0,95–1,62, Mittellinie 1,29–1,9.
- 1,7–2,4 Maßlinie oben (9 über der Rückwand) + „10 m“.
- 2,2–2,9 Maßlinie links (12 neben dem Court) + „20 m“ (um −90° gedreht).
- 2,7–3,4 orange Maßlinie rechts vom Netz bis zur nahen Aufschlaglinie +
  „6,95 m“ (orange), über dem Netz „Netz · 88 cm“ (orange, 5,2).
- 3,2–4,6 Wände: Glasstücke gestaffelt, Gitter blendet ein.
- 4,3–5,0 Kicker unter dem Court „Glas · Gitter · Glas“.

**SceneServe** (`:259`) — Regelwerk „Aufschlag“; mit `targets` in der
Journey „Aufschlag-Taktik“. Bühne 160 × 236, Court (34, 14). Takt
**D = 6,2**; Dauer 12,4 (2 Takte) bzw. 18,6 mit `targets`; Standbild
1,6. Label „Aufschlag diagonal ins Aufschlagfeld“.
- Seite: ungerader Takt = von links (x gespiegelt `10−x`); mit
  `targets` immer von rechts.
- Figuren: Aufschläger „1“ (orange) bei (m(7,2), 18,2), Partner „2“
  (orange, 80 %) bei (m(2,5), 12,6), Gegner (blau, 85 %) bei
  (m(2,6), 1,4) und (m(7,4), 6,9).
- Ball: 0–0,5 fällt aus 1 m auf den Boden neben dem Aufschläger; 0,5–0,95
  springt auf 0,7 m (Sinus); 0,95–2,05 Flug ins diagonale Feld (Ziel
  (m(2,6), 5,4), Scheitel 1,35, z 0,65 → 0); 2,05–2,85 vom Aufsprung an
  die ferne Rückwand (Scheitel 0,55, z 0 → 0,9); 2,85–3,4 zurück vom
  Glas auf y 1,3 (z 0,9 → 0). Schweif: 4 Punkte im Abstand 0,03 s.
  Ausblenden 3,6–4,1.
- Ziel-Aufschlagfeld orange 13 % (Fenster 0,7–4,2, Flanke 0,4);
  Aufprall-Ring 2,05–2,6; ferne Rückwand leuchtet orange im Fenster
  2,85–3,6.
- `Steps` unten: „aufspringen“ (bis 0,95) · „unter Hüfte“ (bis 1,6) ·
  „diagonal“ (bis 2,4) · „Glas ok“ (bis 4,4), danach keiner aktiv.
- Text 6,2 pt `T.t2`: „Punkt 1 · von rechts“ / „Punkt 2 · von links“
  (Fenster 0,2–5,8).
- `targets`: Ziel je Takt T-Linie (4,6 | 5,6), Körper (2,6 | 4,2), Außen
  (0,7 | 5,4); gestrichelter oranger Kreis r 7 ums Ziel; statt Steps der
  Name in Antiqua 10 („T-Linie“, „Körper“, „Außen“).

**SceneWalls** (`:315`) — „Wände & Ballwechsel“. Bühne 160 × 236, Court
(34, 14). Dauer **9**, Standbild 2. Label „Ballwechsel mit
Wandabpraller“.
- Ball: 0–1,3 von Gegner (6,6 | 2,6) in die nahe Hälfte (3,4 | 16,2),
  Scheitel 1,9; 1,3–1,8 weiter an die nahe Rückwand (2,9 | 20), z → 1;
  1,8–2,35 zurück vom Glas (3,0 | 18,6); 2,35–3,5 Spieler 1 spielt zurück
  (6,4 | 4,6), Scheitel 1,7; 3,5–4,2 zum Gegner (6,6 | 2,8); 4,2–4,9
  kein Ball; 4,9–5,55 Spieler 2 vom Netz (6,4 | 12,3) **direkt** an die
  ferne Rückwand (4,6 | 0), z 1,1 → 1,3; 5,55–6,3 fällt herunter.
- Spieler 1 läuft 0,5–1,9 von (3,6 | 16,6) nach (3,0 | 18,4); Spieler 2
  4,2–4,8 von (6,8 | 13,6) nach (6,4 | 12,8).
- Nahe Rückwand leuchtet 1,75–2,6 (gut), ferne 5,5–6,4 (Fehler) mit
  rotem ✕ darüber. Ringe 1,3–1,8 und 3,5–4,0.
- Text Antiqua 9: „Boden, dann Glas — weiter.“ (1,8–4,3), rot „Direkt
  ans Glas — Punkt weg.“ (5,6–8,6); Kicker darunter „Im Spiel“ /
  „Fehler“.

**SceneScore** (`:368`) — „Zählweise“. Bühne 170 × 152. Ein Zustand
je **0,95 s**, 13 Zustände + 1,2 Pause = 13,55 s Loop; Standbild bei
6,2 s (40:40 Einstand). Label „Zählweise: 15, 30, 40, Einstand,
Vorteil, Spiel“.
- Zwei Glasplatten (150 × 34, Radius 9) untereinander mit Orb „A“
  (orange) bzw. „B“ (blau), „Team A/B“ (8 pt `T.t2`). Rechtsbündig der
  Punktestand (34 pt, Space Grotesk 300, „AD“ und „✓“ orange, ✓ 30 pt).
- Folge (A, B, Wort): 0/0 · 15/0 · 15/15 · 30/15 · 30/30 · 40/30 ·
  40/40 Einstand · AD/40 Vorteil · 40/40 Einstand · AD/40 Vorteil · ✓/–
  Spiel · 40/40 **Golden Point** · –/✓ Spiel.
- Wechsel: alter Wert steigt 10 auf und blendet aus, neuer kommt von
  unten, in den ersten 43 % des Zustands (`ez.out`).
- Unten eine Leiter „0 15 30 40 Spiel“ (6,6 pt), aktuelle Stufe orange.
- Mitte unten das Wort in Antiqua kursiv 15 (Spiel orange), gleicher
  Wechsel.
- Kicker oben links: „Mit Vorteil“, ab Zustand 11 „Mit Golden Point“
  (orange).

**SceneAmericano** (`:459`) — „Americano“. Bühne 160 × 128. Runde
**R = 3,2**, 3 Runden = 9,6 s; Standbild 0,2. Label „Americano: Partner
wechseln jede Runde“.
- Zwei Mini-Courts bei (28, 30) und (96, 30), „Court 1“ / „Court 2“.
- Belegung (Sitz 0,1 = Team nah, 2,3 = Team fern):
  R1 `[1,2,3,4] [5,6,7,8]`, R2 `[1,5,2,6] [3,7,4,8]`,
  R3 `[1,8,3,6] [2,7,4,5]` — nie zweimal derselbe Partner.
- Partner-Bänder (Linie 2,4 zwischen Sitz 0–1 orange, 2–3 blau, 55 %)
  blenden 0,1–0,5 ein und R−1,1…R−0,9 aus.
- Wechsel: jede Kugel gleitet auf einem Bogen (±12) zum neuen Sitz,
  Start `R−1 + id·0,035`, Ende `R−0,15 + id·0,035` (leicht gestaffelt).
  Farbe nach Sitz (orange/blau).
- Oben „Runde n“ (Antiqua 9), unten „Jede Runde neue Partner“.

**SceneMexicano** (`:495`) — „Mexicano“. Bühne 160 × 194. Dauer **7**,
Standbild 3. Label „Mexicano: 1 und 4 gegen 2 und 3“.
- Links die Tabelle: Kicker „Tabelle“, Plätze 1–8 (y 22 + 13·(i−1)),
  Ziffer dünn + Balken, der mit dem Platz kürzer wird (40 − i·3,6).
- Rechts zwei Mini-Courts bei (104, 18) und (104, 112).
- Kugel `id` gleitet von ihrer Tabellenzeile zum Court (Bogen ±14):
  hin `1 + id·0,08` bis `2,1 + id·0,08`, zurück `5,6 + id·0,03` bis
  `6,6 + id·0,03`. Sitzwahl `[0,2,3,1]`: Platz 1 → Sitz 0, 2 → 2,
  3 → 3, 4 → 1, also **1+4 nah gegen 2+3 fern**; 5–8 auf Court 2.
- Partnerlinien (orange/blau) und „1+4 · 2+3“ / „5+8 · 6+7“ im Fenster
  2,6–5,6.

**SceneKing** (`:538`) — „Weitere Formate“. Bühne 160 × 110. Takt
**D = 6**, 2 Takte = 12 s (der Tausch ist seine eigene Umkehrung, die
Schleife ist nahtlos); Standbild 1,5. Label „King of the Court: Sieger
steigen auf“.
- Drei **querliegende** Mini-Courts 46 × 26 bei x 8 / 57 / 106, y 48,
  Netz senkrecht (orange). Court 1 links ist der Thron (oranger Rand,
  „Court 1 · Thron“ orange), sonst „Court 2/3“.
- Sechs Paare (je zwei Kugeln r 4,6 nebeneinander, Nummern 1–12), je
  Court zwei Paare (linke/rechte Hälfte). Gewinner = linkes Paar jedes
  Courts (orange, mit Ring, der im Fenster 0,8–2,4 aufblinkt);
  Verlierer blau.
- 2,4–3,6 Bewegung (Bogen ±10): Sieger einen Court nach links (Court 1
  bleibt), Verlierer einen nach rechts (Court 3 bleibt).
- Oben gestrichelter Pfeil nach links, Kicker „Sieger rücken auf“.
  Unten Antiqua 9: „Gewonnen.“ orange (0,8–2,6), dann „Hoch, runter,
  neu gemischt.“ (2,6–6).
- Vereinfachung im Web: Paare wandern als Einheit. Die echte Regel mischt
  auf jedem Court neu (siehe Hinweis in 3.3) — auf iOS nach der Bewegung
  die Partner tauschen lassen.

**ScenePause** (`:596`) — „Pausen & Wertung“. Bühne 160 × 104. Runde
**R = 3,4**, 5 Runden = 17 s; Standbild 2. Label „Pausen-Rotation mit
Ausgleich“.
- Ein Mini-Court bei (30, 20), Bank rechts (132, 52) als gestrichelte
  Pille 24 × 16, Kicker „Pause“.
- Fünf Spieler; pausiert in Runde r: `ids[(4+r) mod 5]` (5, 1, 2, 3, 4).
  Pausierende Kugel grau.
- 1–2 fliegt ein blauer Chip „+Ø“ (20 × 11) auf einem Bogen vom Court zur
  Bank (Fenster 1–2,6).
- Wechsel R−0,9…R−0,1 (Bogen ±12). Rechts unten „Runde n“ (Antiqua 9).

**SceneFormation** (`:641`) — Journey „Aufstellungen“. Bühne 160 × 222,
Court (34, 14). Phase **R = 2,8**, 4 Phasen = 11,2 s; Standbild 0,4.
- Positionen (m) Team A (orange „1“, „2“) / Team B (blau):
  Aufschlag A (7,4|18,4)(2,6|12,6), B (2,6|1,6)(7,4|7,4);
  Angriff A (3|12,4)(7|12,4), B (3|1,6)(7|1,6);
  Verteidigung A (3|18,6)(7|18,6), B (3|7,6)(7|7,6);
  Return A (7,4|18,6)(2,6|13,6), B (2,6|1,6)(7,4|7,4).
- Übergang R−0,9…R−0,05 geradlinig; Name (Antiqua 11, unten) blendet
  über: alter bis R−0,5 aus, neuer ab R−0,5 ein.

**SceneHands** (`:665`) — „Hand-Seiten“. Bühne 160 × 150, nur die nahe
Hälfte (Court bei oy −58). Takt **D = 7**, 2 Takte = 14 s; Standbild 4.
Label „Vorhand zur Mitte“.
- Mittelstreifen x 4–6 m orange (8 % → 14 % bei R+L). Zwei Kugeln bei
  (2,8 | 15,6) „R“ und (7,2 | 15,6) „R“/„L“.
- Vorhand-Fächer (Kreissektor r 26, ±0,75 rad): links fest zur Mitte
  (orange 30 %); rechts dreht von außen (R+R) zur Mitte (R+L) im Takt-
  Ende D−1…D−0,1 und im nächsten Takt zurück; bei R+L orange.
- Kicker „Mitte“ orange; unten Antiqua 10 „Rechts + Rechts“ ↔ „Rechts +
  Links“ (Überblendung D−1…D−0,05).

**SceneShotChoice** (`:705`) — „Schlagwahl“. Bühne 160 × 112,
**Seitenansicht**: Boden y 96, 7 Einheiten/m waagerecht, 22/m
senkrecht. Takt **D = 3,4**, 3 Takte; Standbild 2. Label „Schlagwahl
nach Ballhöhe“.
- Boden 0–20 m, Netz bei 10 m (0,88 m, orange), Wände bei 0 und 20 (3 m,
  40 %). Kugel „Du“ bei 15,9 m.
- Bänder auf der eigenen Seite (11–20 m): **Hoch** 1,8–3,2 m, **Mitte**
  1–1,8, **Tief** 0–1; aktives Band orange 16 % (sonst 4 %), Label
  rechts in Centauri.
- Ball kommt 0,2–1,5 von 3 m nach 15,5 m auf Bandhöhe (2,4 / 1,25 /
  0,45 m) mit Bogen; Rückschlag 1,55–2,6 nach 5 m (bei Tief als hoher
  Lob, Scheitel +3).
- Oben links Antiqua 8: „Smash · Bandeja · Víbora“ / „Volea · Drive“ /
  „Globo · Chiquita“.

**SceneRacket** (`:757`) — „Schläger“. Bühne 160 × 150. Takt **D = 3**,
3 Formen = 9 s; Standbild 4. Label „Schlägerformen: Rund, Tropfen,
Diamant“.
- Die Schläger-Zeichnung (`rackets/<form>.svg`, weiß) liegt **über** der
  Bühne im Rahmen x 33,6, y 14, Höhe 100 (Breite = 100 × Verhältnis).
  Darunter malt die Bühne nur den **Sweet Spot**: Ellipse orange
  (55 % × Puls) plus Hof (+4, 16 % × Puls), Puls
  `0,55 + 0,25·sin(1,3π·t)`. Sweet Spot je Form (Bühnen-Einheiten):
  Rund cy 42, rx 17,5, ry 17,5 · Tropfen cy 42, rx 13,3, ry 20,8 ·
  Diamant cy 28, rx 16,7, ry 5,5.
- Wechsel D−0,9…D−0,05: Sweet Spot wandert (lerp), die Zeichnung
  **dreht wie eine Karte** (`scaleX` 1 → 0, Bild tauschen, 0 → 1).
- Rechts Antiqua 11 „Rund/Tropfen/Diamant“ mit Unterzeile
  „Kontrolle/Allround/Power“; unten ein Regler Kontrolle → Power, Punkt
  bei `i/2`.

**SceneBalls** (`:801`) — „Bälle“. Bühne 160 × 150, 1 m = 44
Einheiten, Boden y 128. Dauer **3,2** Loop; Standbild 0,9. Label
„Sprunghöhe Tennis- und Padelball“.
- **Echte Physik:** g = 9,81, Fallhöhe 2,54 m, zwei Aufsprünge;
  Stoßzahl `e = √(h_Sprung / 2,54)` mit 1,41 m (Tennis) und 1,40 m
  (Padel). Ballradius 3,4 / 3,3.
- Gestrichelte Linie bei 2,54 m mit Label, Band 1,35–1,47 m orange 14 %
  mit Label „1,35–1,47 m“; Labels „Tennis“ (x 52) und „Padel“ (x 108).
  Bewusst fast gleich hoch — ehrlicher als jede Übertreibung.

**SceneFairPlay** (`:841`) — „Fair Play“. Bühne 160 × 142, Court
gleichmäßig verkleinert (1 m = 5,4), **ohne Wände** (`data-bare`).
Dauer **5,2**; Standbild 2,6. Label „Nach dem Match: Handschlag am Netz“.
- 0,3–1,8 laufen beide Teams ans Netz (A von (3|18)(7|18,4) nach
  (3,2|11,4)(6,8|11,4); B von (3|2)(7|1,6) nach (3,2|8,6)(6,8|8,6)),
  4,4–5,1 zurück.
- An den Handschlag-Punkten auf dem Netz (x 3,2 und 6,8) orange Punkte
  mit wachsendem Ring (Puls 1,8–2,6), Fenster 1,8–3,6; dazu Antiqua 9
  „Netz. Hand. Danke.“

**Zuordnung Szene → Kapitel:** Court → court; Serve → aufschlag (und
angaben mit `targets`); Walls → waende; Score → zaehlung; FairPlay →
fairplay; Americano → americano; Mexicano → mexicano; King → formate;
Pause → rotation; Formation → aufstellungen; Hands → haende;
ShotChoice → schlagwahl; Racket → schlaeger; Balls → baelle. Keine
Szene: ritmodna (Wortmarke), glossar.

**Fallstricke**

- Centauri nur für kurze Wörter (Kicker), nie für Zahlen; Sätze in der
  Antiqua (`serif`) oder Space Grotesk. „Neue Partner jede Runde“ lief in
  Centauri aus der Karte.
- Der Court muss **maßstabsgetreu** bleiben (Seitenverhältnis 1:2, kein
  ungleichmäßiges Strecken) — sonst sieht das Netz nach Fehler aus.

---

## 5. 3D

### 5.1 Regelwerk in 3D (`src/rules3d.js`)

**Prinzip im Web:** keine eigene Animation. `createRuleScene(canvas,
root, {id, reduced})` (`src/rules3d.js:161`) liest **je Bild das SVG
der 2D-Szene** und baut daraus die 3D-Szene. Wer eine Szene ändert,
ändert nur die 2D-Fassung.

- Elemente mit `data-k` werden echte Körper: `court` (Boden mit
  Kunstrasen-Textur `#1e4e93`, Linien als flache Bänder, Netz mit
  Maschen-Alphamap und orangem, leicht leuchtendem Band, Pfosten, Glas
  als `MeshPhysicalMaterial`, Gitter; dieselben Einsätze
  `draw/walls/mesh/glassHi` wie 2D), `mini` (Mini-Court, `data-dir="h"`
  = querliegend wie bei King of the Court), `orb` (Glaskugel mit
  Teamfarbe als Randleuchten per Rim-Shader, Nummer darin), `ball`
  (Ball in echter Höhe z, Schattenfleck, Schweif aus `data-trail`).
- Alles andere wird **flach auf den Boden gelegt**: Linien, Pfade
  (M/L/H/V/Z), Rechtecke, Kreise, Text — mit Farbe, Deckkraft,
  Strichmuster und Zeichen-Fortschritt des SVG; Text als Textur.
  Flache Ellipsen (gekippte Kreise in 2D) werden wieder rund.
  `data-slab` macht aus einem Rechteck eine Glasplatte (Anzeigetafel der
  Zählweise).
- Einheiten: 2D 1 m = 9 Einheiten, 3D Meter; Mitte der viewBox =
  Ursprung, SVG-y → 3D-z (unten im Bild = zur Kamera).
- **Kamera** rahmt den tatsächlich gezeichneten Inhalt (`getBBox`,
  Fläche wächst nur, Kamera folgt weich mit 6 % je Bild), Abstand per
  Binärsuche, bis alle Ecken (Höhe 0 und 1,6 m) im Bild sind. Neigung
  (Polarwinkel) je Kapitel `POL`: zaehlung .5, formate .7, americano
  .74, mexicano .7, rotation .74, fairplay .86, sonst .9. Leichtes
  Schweben `sin(t/18·2π)·0,07` rad. Ziehen dreht ±1,2 rad
  (0,006 rad/pt).
- Kein eigener Hintergrund: transparent, der Boden ist nur
  Schattenfänger (`ShadowMaterial`, 38 %). Licht: Himmel/Boden-Licht,
  warmes Hauptlicht mit weichen Schatten, kühles Fülllicht,
  Umgebungs-Map (RoomEnvironment). ACES-Tonemapping.
- Läuft nur im Bild; bei reduzierter Bewegung liest sie alle 400 ms.

**Empfehlung für iOS**

- **Version 1: nur 2D** (Canvas-Szenen aus 4.4/4.5). Den Schalter
  „Animationen in 3D“ in den Einstellungen in V1 weglassen oder
  deaktiviert zeigen. Das spart den größten Einzelaufwand.
- **Später:** nicht SVG parsen. Stattdessen die Szenenfunktion so
  schreiben, dass sie je `t` eine **Szenenbeschreibung** liefert
  (`[ScenePrimitive]`: `.court(params)`, `.orb(x,y,team,label,ring)`,
  `.ball(x,y,z,trail)`, `.line/.path/.text(…)`). Ein Renderer zeichnet
  sie per `Canvas` (2D), ein zweiter per **RealityKit** (`RealityView`,
  ab iOS 18) in 3D. Das ist genau das `data-k`-Prinzip, nur ohne den
  Umweg über das DOM.
- SceneKit ist seit 2025 von Apple als veraltet markiert; für neue
  3D-Arbeit RealityKit nehmen. Glaskugel: `PhysicallyBasedMaterial` mit
  Clearcoat und Transparenz, Teamfarbe als Emission am Rand
  (`CustomMaterial`-Shader oder ein leicht größerer, emissiver
  Ring); Schatten über `GroundingShadowComponent`.

### 5.2 Spielzug-Simulator (`src/stylePlays.js`, `src/sim3d.js`)

**Daten (`STYLE_PLAYS`, `style-plays.json`)** — ein Spielzug je Typ,
feste Choreografie, redaktionell gesetzt:

| Typ | `title` | `sub` | Konter durch (`counter.by`) | ab Schritt (`from`) |
|---|---|---|---|---|
| toro | Smash por tres | {H} beendet den Punkt von oben | muro, motor | 2 |
| muro | Der Lob | {H} holt die Gegner vom Netz | toro, hysterica | 1 |
| chico | Die Chiquita | {H} spielt sich ohne Risiko ans Netz | fantasma | 1 |
| individuoso | Der Aufbau | {H} gewinnt den Punkt in drei Schlägen | chico | 3 |
| fantasma | Die Finte | {H} spielt den Ball, mit dem keiner rechnet | motor | 3 |
| motor | Der Konter | {H} macht aus Abwehr Angriff | muro | 2 |
| hysterica | Der Lauf | {H} nimmt den Schwung mit in den nächsten Ball | individuoso, muro | 2 |

Format (`src/stylePlays.js:1–25`):

```text
STYLE_PLAYS[id] = {
  title, sub,                         // sub mit Platzhaltern {H} {P} {G} {g}
  start: { p: [[x,z]×4], b: [x, höhe, z] },
  steps: [ { c: "Satz mit {H}…", p: [[x,z]×4],      // Positionen am ENDE des Schritts
             b: [[x, höhe, z, bogen], …],           // Wegpunkte des Balls
             zone?: [x, z, w, t],                    // orange Zielzone am Boden
             d?: Sekunden (Vorgabe 2.2) }, … ],
  counter?: { by: [ids], sub, from: n, steps: [ … ] }
}
```

- Koordinaten in Metern **aus Sicht des Helden**: x 0…10 links → rechts,
  z = Abstand zum Netz; Held bei z > 0, Gegner z < 0, Rückwände ±10.
  Aufschlaglinien bei ±6,95.
- Rollen in `p` in dieser Reihenfolge: **H** Held, **P** Partner,
  **G** der Gegner, um den es geht (bzw. der kontert), **g** der andere
  Gegner.
- `bogen` = Scheitelhöhe über der geraden Verbindung zum Wegpunkt.
  Aufsetzer und Wand sind einfach Wegpunkte (Höhe 0 bzw. z = ±10).
- Volltexte aller Schritte: `style-plays.json`.

**`scenesFor(bottom, top)`** (`src/stylePlays.js:148`) — aus zwei
Teams (je zwei Stil-ids) bis zu vier Szenen:

1. Für jedes Team (`team` 0 = unten, 1 = oben) und jeden Typ darin (ohne
   Doppelte über beide Teams): den Spielzug des Typs nehmen.
2. **Konter-Logik:** steht im gegnerischen Team ein Typ aus
   `counter.by`, wird er **G** (der erste passende), die Szene heißt
   `<id>-k`, `sub` = `counter.sub`, und die Schritte sind
   `steps[0..<from] + counter.steps` statt aller `steps`. Sonst ist G
   der erste Gegner.
3. `ids` = [Held, sein Partner, G, g]; `seat` = Feldplatz je Rolle
   (0/1 = unten links/rechts, 2/3 = oben links/rechts):
   `[team·2+i, team·2+1−i, (1−team)·2+gi, (1−team)·2+1−gi]`.
4. Platzhalter `{H}{P}{G}{g}` → Vorname des Typs (Teil vor „ / “).
5. Spielt der Held **oben** (`team` 1): Szene um 180° drehen —
   `(x, z) → (10−x, −z)`, Zone `[10−x−w, −z−t, w, t]`.
6. `d` je Schritt Vorgabe 2,2 s.

Ausgabe je Szene: `{id, hero, team, counter, title, sub, seat, start,
steps}`. Ein Beispiel (`toro, muro` unten gegen `motor, fantasma` oben)
liegt in `style-plays.json`: `toro-k` (Motor bringt den Smash zurück),
`muro`, `motor-k` (Muro steht schon da, wo der Konter hin soll),
`fantasma`.

**`defaultTeams(my)`** (`:176`): eigener Typ (sonst toro) + sein erster
Wunschpartner (`STYLE_GUIDE[my].mit.partners[0]`) unten; oben die ersten
zwei aus `[muro, motor, fantasma, toro, chico]`, die nicht schon unten
stehen.

**Die Bühne (`createSim`, `src/sim3d.js:46`)**

- **Zeitleiste:** `INTRO` 1,1 s (Kugeln gleiten auf die Startplätze,
  Ball an `start.b`), dann je Schritt `d` Sekunden + `HOLD` 0,55 s,
  am Ende `OUT` 1,9 s. Gesamtdauer `INTRO + Σ(d + HOLD) + OUT`.
- **Ball im Schritt:** die Wegpunkte bilden Teilstrecken; ihr Zeitanteil
  ist proportional zu `L = Länge + bogen·1,2 + 0,6` (Länge 3D). Position
  auf einer Teilstrecke: linear + `4·bogen·q·(1−q)` in der Höhe. Kein
  Easing beim Ball.
- **Spieler:** Lage `lerp(p0, p1, ez(u))` mit `u` = Fortschritt im
  Schritt (`ez` = Kubik-ein-aus); Kugeln folgen weich (Faktor 0,5 je
  Bild); leichtes Schweben `sin(time·2,2 + i·1,7)·0,03`. Ohne Szene
  stehen sie auf `HOME` = (2,8|6) (7,2|6) (2,8|−6) (7,2|−6).
- **Zielzone:** oranges Rechteck am Boden, blendet je Schritt auf 42 %.
- **Ball:** gelb-grün `#d9f23a` leicht leuchtend, Radius 0,2 m,
  Schattenfleck (wächst mit Höhe), Schweif aus 7 Kugeln.
- **Kugeln:** Radius 0,8 m, Glas (Transparenz 22 %, Clearcoat),
  Randleuchten in Teamfarbe (unten orange, oben blau `#4aa3ff`), darin
  ein **Karton-Scheibchen** `#F1E9D8` mit dem **selbst gezeichneten
  Zeichen** des Typs in seiner Akzentfarbe (Kreis-Kontur, Dreieck,
  Quadrat, Sechseck-Kontur, Vollkreis, Doppeldreieck, Herz —
  `symbol()`, `src/sim3d.js:33`; nicht als Schrift-Glyph, weil darauf
  kein Verlass ist), darüber der Name (Antiqua kursiv fett, unten
  orange-hell `#ff9a4d`, oben weiß), am Boden ein Ring in Teamfarbe.
- **Court:** Rasen `#123a7c`, Rand `#0c234a`, Linien weiß, Netz mit
  orangem Band, Glaswände sehr schwach (7 % fern, 4 % nah); **die Wand
  zur Kamera trägt weder Rahmen noch Gitter**.
- **Kamera:** zwei Ansichten auf **einem** Canvas — `idle` (Polarwinkel
  0,8, von oben, in einem Band: `setViewOffset` verschiebt nur den
  Bildmittelpunkt) und `kino` (Polarwinkel 1,2, tief hinter dem unteren
  Team, ganzer Screen). Übergang weich (`1 − e^(−3,2·dt)`). Abstand per
  Binärsuche so, dass ferne Rückwand und Ecken im Bild sind; im Kino
  dürfen die vorderen Ecken aus dem Bild laufen. Leichtes Pendeln.
- API: `setTeams(ids, names)`, `play(scene)`, `stop()`, `pause(on)`,
  `setMode('idle'|'kino')`, `setBand([oben, höhe])`, `dispose()`;
  Rückmeldungen `onState({playing, paused, step, count, caption})`,
  am Ende `onState({done: id})`, `onProgress(0…1)`.
- Reduzierte Bewegung: Schritte springen (Ball sofort am Ziel), Takt
  250 ms.

**Empfehlung für iOS**

- **Version 1:** Simulator als **2D-Draufsicht** in `Canvas` (Court von
  oben wie die Szenen, Kugeln mit Poster-Scheibchen, Ball mit Schatten
  und Höhenversatz, Zielzone, Satz unten). Die Daten und die Zeitleiste
  oben gelten unverändert. Das Kino (Kamerafahrt) entfällt.
- **Später:** RealityKit-Szene mit derselben Zeitleiste; zwei
  Kamerapositionen und eine animierte Fahrt dazwischen; das Band
  entspricht einem verschobenen Bildausschnitt (alternativ: die 3D-View
  nur im Band zeigen und für das Kino auf Vollbild vergrößern).
- `scenesFor`/`defaultTeams` als reine Swift-Funktionen in `RitmoCore`
  mit einem Test gegen die Beispielausgabe in `style-plays.json`.

### 5.3 Taktik-Board (`src/tactics3d.js`) — für V1 weglassen

- Im Web ausgeblendet (`TACTICS_ON=false`). **Nicht in Version 1.**
- Datenmodell (`tactics-plays.json`): Spielzug `{id, name, sub, steps}`,
  Schritt `{label, p: [[x,z]×4], b: [x,y,z], h}` — Meter, Court-Mitte
  im Ursprung, Netz entlang x; Team A (orange, 1+2) bei z > 0, Team B
  (blau, 3+4) bei z < 0; `h` = Scheitelhöhe des Balls auf dem Weg **zu**
  diesem Schritt (Ball `4h·u(1−u)`, Spieler mit Easing). Vier
  Spielzüge: „Globo & Netz erobern“, „Bandeja statt Smash“, „Aufschlag
  & Volley“, „Eigener Spielzug“. Wetter: Sonne, Regen, Nacht, Nebel,
  Schnee (je Himmel-, Nebel-, Licht- und Rasenfarben).
- Bildsprache: Toon-Shading in drei Stufen, schwarze Konturen
  (inverted hull), schwebende Insel mit Clubhaus, zweitem Court, Teich,
  Bach, Wasserfall, Windmühle, Ballon, Wolken, Vögeln. Lichtmasten
  zwischen Kamera und Court werden ausgeblendet.
- Bearbeiten: Spieler/Ball ziehen ändert den aktuellen Schritt (Hälften
  erzwungen), leere Fläche dreht, Pinch zoomt; Schritte 2–8.
- Falls später: RealityKit mit `CustomMaterial` (Toon) — das ist eine
  eigene, große Aufgabe.

---

## 6. Assets

Alle unter `public/assets/` im Web-Repo. Für Xcode in einen Asset
Catalog übernehmen.

### 6.1 Strichzeichnungen der Schlagarten (`public/assets/shots/`)

| Datei | Schlag | viewBox |
|---|---|---|
| `smash.svg` | Smash / Remate | 284 × 392 |
| `bandeja.svg` | Bandeja | 371 × 370 |
| `vibora.svg` | Víbora (Ausholbewegung über Kopf) | 290 × 382 |
| `volea-vorhand.svg` | Volea, Vorhand | 343 × 311 |
| `volea-rueckhand.svg` | Volea, Rückhand | 332 × 292 |
| `drive-vorhand.svg` | Drive, Vorhand | 329 × 329 |
| `drive-rueckhand.svg` | Drive, Rückhand | 318 × 321 |
| `globo.svg` | Globo (Ausfallschritt, steigende Flugkurve) | 391 × 253 |
| — | Chiquita (keine Zeichnung) | — |

- Gefüllte Pfade `#111111` (schwarz) auf transparent. In Xcode als
  SVG-Asset mit **„Preserve Vector Data“** und **Render As: Template
  Image** — dann färbt `.foregroundStyle` sie wie die CSS-Maske.
- **Vertauschungs-Falle:** Die ursprünglich gelieferten Dateien
  `lop.svg` und `vibora.svg` waren vertauscht. Im Repo sind sie
  korrigiert (`globo.svg` = Ausfallschritt mit steigender Flugkurve,
  `vibora.svg` = Ausholbewegung über Kopf). Wer neue Zeichnungen
  bekommt, **prüft das Bild, nicht den Dateinamen**.

### 6.2 Schlägerformen (`public/assets/rackets/`)

`rund.svg` (384 × 676), `tropfen.svg` (372 × 676), `diamant.svg`
(382 × 676) — gefüllte Konturen, kein Text (Schriftzug „SWEETSPOT“ der
Vorlage übermalt). Seitenverhältnis Breite/Höhe = `RACKET_RATIO`. Im Web
hängt `?v=2` an der URL (Cache des Service Workers) — auf iOS
irrelevant. Ebenfalls als Template-SVG übernehmen. Die Szene braucht
dieselben Dateien.

### 6.3 Spielstil-Poster

| Datei | Typ | Pixel |
|---|---|---|
| `chicochica.jpeg` | Chico / Chica | 418 × 487 |
| `toro.jpeg` | Toro | 422 × 486 |
| `individuoso.jpeg` | Individuoso | 430 × 487 |
| `muro.jpeg` | Muro | 416 × 476 |
| `fantasma.jpeg` | Fantasma | 433 × 476 |
| `motor.jpeg` | Motor | 430 × 477 |
| — | Hysterica: **kein Poster**, Karton-Ersatz (2.11) | — |

Angezeigt immer mit Seitenverhältnis 422 : 486 und `cover`
(`.aspectRatio(422/486, contentMode: .fill).clipped()`). Die alte
`public/assets/README.md` spricht noch von 7:5 — das gilt nicht mehr.

### 6.4 Hero- und Hintergrundbilder

| Datei | Verwendung | Format laut Inhalt | Pixel |
|---|---|---|---|
| `regelwerkhero.jpeg` | Landing Regelwerk, Cover-Motiv | JPEG | 736 × 487 |
| `journeyhero.jpeg` | Landing Journey, Cover-Motiv | **WebP** (Endung täuscht!) | 1200 × 630 |
| `home-bg.jpg` | Foto aller Foto-Screens, Wallpaper „Foto“, Cover-Motiv | **PNG mit Alpha** (Endung täuscht!) | 440 × 956 |
| `splash-intro-poster.jpg` | Standbild des Splash, Cover-Motiv | JPEG | 720 × 1280 |

**Falle:** Zwei Dateien tragen die falsche Endung. Browser lesen sie
trotzdem; Xcode-Asset-Catalogs und manche Werkzeuge nicht zuverlässig.
Vor dem Import umwandeln, z. B. `sips -s format jpeg journeyhero.jpeg
--out journeyhero.jpg` und `sips -s format png home-bg.jpg --out
home-bg.png`. Die Cover-Namen in gespeicherten Turnieren
(`tourney.cover = "journeyhero.jpeg"`) dann über eine Tabelle auf die
neuen Asset-Namen abbilden, nicht die Daten ändern.

### 6.5 Newsletter-Bilder (`public/assets/whatsnew/`)

`qs-home.jpg` (732 × 496), `qs-sheet.jpg` (780 × 904), `court-setup.jpg`
(648 × 542), `court-play.jpg` (724 × 518) — Screenshots der Web-App.
Für iOS durch eigene Ausschnitte ersetzen (3.10).

### 6.6 Was zu den Bibel-Glyphen gehört

Icons der Kapitel (Buch, Journey, Courts, Target, Schriftrolle, Hand,
Pokal, Stoppuhr, DNA, Maske, Tennisball, Personen, Schläger,
Scan-Linie) stehen in `src/icons.jsx`; Zeichnung und SF-Symbol-Ersatz
siehe [05-design-system.md](05-design-system.md). Der Schlüssel im JSON
(`icon`) ist der Name der Web-Komponente.

---

## 7. Checkliste für die Umsetzung

1. `content/*.json` ins Bundle, Modelle aus 3.1, Lade-Funktion.
2. `ContentBlockView` mit den vier Bausteinen (2.5), Markdown-Fett.
3. Bibel-Hub, Landing, Inhaltsverzeichnis, Merker (`@AppStorage`).
4. `ChapterPager` mit mitlaufendem Kopf (2.4) — Abnahme: Wischen folgt
   dem Finger, Segmente füllen sich stetig, Nachbarseite wird nicht neu
   aufgebaut (Szene läuft beim Ankommen schon), Zurückblättern behält
   die Scrollposition.
5. Szenen als `Canvas` + `TimelineView` (4.4/4.5), nur sichtbar
   laufend, Standbild bei „Bewegung reduzieren“.
6. Schlagarten mit Template-SVGs und Einzug; Schlägerformen.
7. Spielstile: Spektrum, Detail mit drei Reitern, Partner-Sprung.
8. FAQ mit Suche und Akkordeon.
9. Simulator V1 in 2D (5.2); 3D und Taktik-Board später.
10. Rechtstexte für iOS überarbeiten lassen (3.9), `OPERATOR` füllen.
11. Assets mit falscher Endung umwandeln (6.4).
12. Nach Inhaltsänderungen im Web: `node docs/ios/tools/export-content.mjs`
    und die JSON-Dateien neu ins Bundle.
