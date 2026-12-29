# 05 · Design-System

Alles, was RITMO *aussehen* lässt: Farben, Schriften, Raster, Material,
Fotos, Bewegung, Icons, Assets. Jede Zahl hier stammt aus dem Code; die
Quelle steht dabei (`src/datei:zeile`). Die Begründungen sind Teil der
Spezifikation: sie stehen da, weil jede dieser Entscheidungen einmal
anders war und zurückgenommen wurde.

**Einheiten.** Im Web sind alle Maße CSS-Pixel. Auf dem iPhone ist
1 CSS-px = 1 pt. Wo „px“ steht, ist in SwiftUI also derselbe Zahlenwert
in Punkten gemeint. Referenzgerät ist 390 × 844 pt (iPhone 12–15); dort
wurden alle Grenzwerte („passt bei 390 px“) gemessen.

**Wo die Tokens in Xcode hingehören:** `DesignSystem/Colors.swift`,
`Fonts.swift`, `Spacing.swift`, `Glass.swift`, `Motion.swift`,
`Icons/` (siehe [09](09-ios-umsetzungsplan.md)).

---

## 1. Farben

### 1.1 Nur ein Theme: `glass`

Im Web gibt es sieben CSS-Variablensätze (`dark`, `glass`, `glass-light`,
`light`, `padel`, `wimbledon`, `funky`) in `src/theme.js:102–312`.
**Wählbar ist nur noch `glass`** („RITMO Liquid Glass“). Gespeicherte
Altwerte fallen auf `glass` zurück. Die iOS-App baut **nur `glass`**,
immer dunkel. Kein Light Mode, kein Theme-Schalter. In SwiftUI:
`.preferredColorScheme(.dark)` an der Wurzel, Statusleiste hell.

Regel aus dem Web, gilt 1:1: **Nie Hex-Werte in Komponenten.** Jede
Farbe kommt aus einem Token (`Color.ritmo.o` o. ä.). Ausnahme sind
Bildinhalte (Wallpaper-Verläufe, Medaillen) und die „Tinte“ auf
gefüllten Knöpfen (siehe 1.4).

### 1.2 Alle Tokens des Themes `glass` mit exakten Werten

Quelle: `src/theme.js:139–174` (Theme-Satz), `:326–329` (`--homeHeaderGrad`
für glass, weil glass in keiner der Ausnahmelisten steht), `:351–354`
(`--yellow`), `:357` (`--ball`), `:364–369` (Foto-Glas).

| Token (CSS) | JS-Spiegel | Wert | RGBA dezimal | Rolle |
|---|---|---|---|---|
| `--bg` | `T.bg` | `#060709` | 6, 7, 9, 1.0 | Grund hinter allem; html/body/Statusleiste |
| `--card` | `T.card` | `rgba(255,255,255,0.055)` | weiß 5,5 % | halbtransparente Fläche (Sheets, ältere Karten) |
| `--card2` | `T.card2` | `rgba(255,255,255,0.10)` | weiß 10 % | zweite Ebene (Eingabefelder, Nebenknöpfe) |
| `--border` | `T.border` | `rgba(255,255,255,0.13)` | weiß 13 % | Haarlinie älterer Flächen, Sheet-Griff |
| `--sep` | `T.sep` | `rgba(255,255,255,0.07)` | weiß 7 % | Trenner in alten Listen |
| `--t1` | `T.t1` | `#FFFFFF` | weiß 100 % | Text primär, Glyphen |
| `--t2` | `T.t2` | `rgba(255,255,255,0.66)` | weiß 66 % | Text sekundär, Standfirst, Unterzeilen |
| `--t3` | `T.t3` | `rgba(255,255,255,0.42)` | weiß 42 % | Text tertiär, Einheiten, Platzhalter, inaktive Glyphen |
| `--t4` | `T.t4` | `rgba(255,255,255,0.18)` | weiß 18 % | gedimmt (Nullen, inaktive Segmente) |
| `--o` | `T.o` | `#FF7A1A` | 255, 122, 26 | **Marke, „weiter“, Status „läuft“, Akzent** |
| `--oSoft` | `T.oSoft` | `rgba(255,122,26,0.16)` | Orange 16 % | gewählter Hintergrund (eigene Tabellenzeile, King-Plakette) |
| `--oGlow` | `T.oGlow` | `rgba(255,122,26,0.30)` | Orange 30 % | Schein um gewählte Karten, Schatten unter Play-Knopf |
| `--oFlash` | `T.oFlash` | `rgba(255,122,26,0.16)` | Orange 16 % | kurzer Aufblitz-Grund (`.flash`) |
| `--g` | `T.g` | `#30D158` | 48, 209, 88 | Erfolg: „✓ FERTIG“-Plakette, „Sieg“ |
| `--r` | `T.r` | `#FF453A` | 255, 69, 58 | **Abbruch/Endgültiges**, Löschen, „Niederlage“, Zeit abgelaufen |
| `--blue` | `T.blue` | `#0A84FF` | 10, 132, 255 | **nachsehen/Nebenhandlung**, Pause, „Danach“, Gruppe B/Herren |
| `--blueSoft` | `T.blueSoft` | `rgba(10,132,255,0.20)` | Blau 20 % | Grund von `PauseBonusChip`, Pause-Hinweis |
| `--blueGlow` | `T.blueGlow` | `rgba(10,132,255,0.5)` | Blau 50 % | Schein blau |
| `--yellow` | `T.yellow` | `#FFC93C` | 255, 201, 60 | **der Weg zurück** („‹ Zurück“) |
| `--yellowSoft` | `T.yellowSoft` | `rgba(255,201,60,0.12)` | Gelb 12 % | Grund gelber Konturknöpfe |
| `--gold` | `T.gold` | `#D4B483` | 212, 180, 131 | Konfetti, Liga-Akzente |
| `--ball` | `T.ball` | `#D8F23B` | 216, 242, 59 | der Ball in den Bibel-Szenen (Gegenstand, keine Rolle) |
| `--glass` | `T.glass` | `rgba(14,14,18,0.36)` | 14,14,18 · 36 % | Ruhezustand gedrückter Glaskarten (Rücksetzwert in `onPointerUp`) |
| `--glassHi` | `T.glassHi` | `rgba(255,255,255,0.10)` | weiß 10 % | **gedrückt**, Füllung kleiner Glasknöpfe, Netz-Kreis offen |
| `--glassLine` | `T.glassLine` | `rgba(255,255,255,0.20)` | weiß 20 % | Haarlinie auf Foto-Screens, Felder, Konturknöpfe |
| `--glassSep` | `T.glassSep` | `rgba(255,255,255,0.12)` | weiß 12 % | Trenner in Glaslisten, `SectionRule`-Linie |
| `--headerGrad` | – | `linear-gradient(160deg, #FF7A1A 0%, #8A3D0B 34%, #131018 70%, #060709 100%)` | | Altlast, nur Legacy-Kopfbereiche |
| `--homeHeaderGrad` | – | `linear-gradient(160deg, #FF7A1A 0%, #8A3D0B 30%, #1E1208 64%, #060709 100%)` | | Altlast (alter Home-Kopf); auf iOS nicht nötig |
| `--bgGrad` | `T.bgGrad` | drei Ebenen, s. u. | | Screen-Grund ohne Foto (Auth-Screens nutzen `T.bg` flach) |

`--bgGrad` (glass), von oben nach unten gestapelt (`src/theme.js:167–173`):

1. `radial-gradient(120% 60% at 85% -12%, rgba(255,122,26,0.16) 0%, transparent 60%)` – oranges Licht rechts oben
2. `radial-gradient(110% 70% at -10% 26%, rgba(10,132,255,0.12) 0%, transparent 58%)` – blaues Licht links
3. `radial-gradient(125% 85% at 50% 0%, mix(weiß 6 %, #060709) 0%, #060709 76%)` – „Kuppel“ oben, `mix(…)` ≈ `#151618`

SwiftUI: `ZStack { Color.ritmo.bg; RadialGradient(...)×3 }` mit
`.ignoresSafeArea()`. RadialGradient braucht absolute Radien: bei 390 ×
844 entspricht „120 % 60 %“ einem Ellipsenradius von 468 × 506 pt; als
Näherung ein Kreis mit `endRadius = 0.6 × Bildhöhe`, Mittelpunkt
`UnitPoint(x: 0.85, y: -0.12)`.

**Weitere Konstanten, die keine Theme-Tokens sind, aber fest gelten:**

| Name | Wert | Quelle | Wofür |
|---|---|---|---|
| `GLASS.background` | `rgba(255,255,255,.06)` | `App.jsx:2474` | Inhaltskarten (siehe 4.1) |
| `GLASS.border` | `1px solid rgba(255,255,255,.22)` | `App.jsx:2475` | |
| `LB_MEDAL` | `#FFC83D`, `#C9CDD2`, `#D9883F` | `App.jsx:8301` | Platz 1–3 in Tabellen, `MedalIcon` |
| `GRPB` = `PCOLS[1]` | `#0A84FF` | `tournament.js:33` | Gruppe B / Herren (♂) |
| Gruppe A / Damen | `T.o` | `App.jsx:9061` | (♀) |
| Swipe „mehr“ | `#8E8E93` | `App.jsx:7612` | iOS-Systemgrau |
| Suchtreffer | `#FFE600` auf `#000` | `icons.jsx:302` | `Hl` in der App-FAQ |
| `PCOLS` | `#FF7A1A #0A84FF #30D158 #BF5AF2 #FF375F #FFD60A #64D2FF #5E5CE6 #FF9500 #AC8E68 #32D74B #5AC8FA` | `tournament.js:33` | alte Spielerfarben; im Turnier **nicht mehr sichtbar** (Kugeln sind farblos) |
| Scrim hinter Sheets/Modals | `rgba(0,0,0,.7)` + Blur 4 | z. B. `App.jsx:8245` | |
| Scrim Pause-Dialog | `rgba(0,0,0,.55)` + Blur 6 | `App.jsx:15605` | |

### 1.3 Vier Rollen, vier Farben

Jede Farbe hat eine Aufgabe. Ein Knopfstapel muss sich daran ablesen
lassen, welcher Weg der Hauptweg ist.

| Token | Rolle | Beispiele |
|---|---|---|
| `o` Orange | die Marke, **„weiter“**, Status „läuft“ | `Weiter ›`, `Turnier starten ›`, `14 : 7 bestätigen ›`, laufende Zeit, aktiver Tab |
| `r` Rot | **Abbruch / Endgültiges** | `■ Turnier beenden`, Löschen, `Papierkorb leeren` |
| `blue` Blau | **nachsehen**, Nebenhandlung, Pause, Zukunft | `Review` im Beenden-Sheet, `PauseBonusChip`, „Danach“-Seite |
| `yellow` Gelb | **der Weg zurück** | `‹ Zurück` im Assistenten, im Onboarding, im Beenden-Sheet, „Zurück“ im Papierkorb |

Begründungen, die man nicht verlieren darf:

- Vor der Gelb-Rolle trugen „zurück“ und „nachsehen“ dieselbe graue
  Kontur wie jeder Nebenknopf. In einem Stapel aus drei Knöpfen sah der
  Ausweg aus wie die Nebensache daneben.
- **Orange ist Status, kein Schmuck.** Glyphen sind weiß (`t1`), nicht
  orange. Ein Court-Name stand eine Zeit lang als orange Plakette da und
  las sich wie ein Zustand. Orange bleibt Ressort (Kicker), laufend,
  gewählt, Hauptweg.
- **Grün** heißt nur „fertig/Sieg“. Der Start-Knopf war früher grün und
  wurde orange: Starten ist „weiter“, nicht „erledigt“.

### 1.4 Tinte auf gefüllten Flächen

Text/Glyphen auf einer **gefüllten** Farbfläche richten sich nach der
Füllung, nicht nach dem Theme: auf Orange und Gelb immer `#000`, auf
Blau und Rot immer `#FFF`, auf Weiß (`t1`-Pillen) `#000`. Im Web steht
dort deshalb bewusst `'#000'`/`'#fff'` statt `T.bg`/`T.t1`
(`App.jsx:14093`). In Swift: `Color.black`/`.white` direkt, als
benannte Konstanten `ink.onAccent = .black`, `ink.onBlue = .white`.

### 1.5 Swift-Vorlage

```swift
extension Color {
  enum ritmo {
    static let bg        = Color(red: 6/255,  green: 7/255,   blue: 9/255)
    static let card      = Color.white.opacity(0.055)
    static let card2     = Color.white.opacity(0.10)
    static let border    = Color.white.opacity(0.13)
    static let sep       = Color.white.opacity(0.07)
    static let t1        = Color.white
    static let t2        = Color.white.opacity(0.66)
    static let t3        = Color.white.opacity(0.42)
    static let t4        = Color.white.opacity(0.18)
    static let o         = Color(red: 1, green: 122/255, blue: 26/255)   // #FF7A1A
    static let oSoft     = o.opacity(0.16)
    static let oGlow     = o.opacity(0.30)
    static let g         = Color(red: 48/255, green: 209/255, blue: 88/255)
    static let r         = Color(red: 1, green: 69/255,  blue: 58/255)
    static let blue      = Color(red: 10/255, green: 132/255, blue: 1)
    static let blueSoft  = blue.opacity(0.20)
    static let yellow    = Color(red: 1, green: 201/255, blue: 60/255)
    static let yellowSoft = yellow.opacity(0.12)
    static let gold      = Color(red: 212/255, green: 180/255, blue: 131/255)
    static let ball      = Color(red: 216/255, green: 242/255, blue: 59/255)
    static let glass     = Color(red: 14/255, green: 14/255, blue: 18/255).opacity(0.36)
    static let glassHi   = Color.white.opacity(0.10)
    static let glassLine = Color.white.opacity(0.20)
    static let glassSep  = Color.white.opacity(0.12)
    static let medal: [Color] = [.init(hex: 0xFFC83D), .init(hex: 0xC9CDD2), .init(hex: 0xD9883F)]
  }
}
```

**Halbtransparente Flächen über Inhalt** (Sheets, Dialoge): `card` allein
ist 5,5 % Weiß. Im Web lag dadurch der orange Weiter-Knopf des
Assistenten sichtbar *durch* ein Sheet hindurch, und die Tabelle im
Beenden-Sheet bekam den Spielstand von dahinter durchgereicht. Deshalb
ist der Grund solcher Flächen **zweilagig**: `card` über `bg`
(`linear-gradient(card,card), bg`, z. B. `App.jsx:8251`). In SwiftUI:
`.background(Color.ritmo.card).background(Color.ritmo.bg)` oder als
`.presentationBackground { ZStack { Color.ritmo.bg; Color.ritmo.card } }`.

---

## 2. Typografie

### 2.1 Familien und ihre einzige Aufgabe

„Sport meets Lifestyle“: die App soll sich lesen wie ein Sportmagazin,
nicht wie ein Einstellungsdialog. Jede Familie hat genau eine Aufgabe.

| Token | Familie | Wofür | Nie für |
|---|---|---|---|
| `fontSans` = `fontText` | **Space Grotesk** 300 / 400 / 500 / 600 / 700 | alles andere: Fließtext, Unterzeilen, Knöpfe, Felder, **alle Zahlen** (mit `tabular-nums`) | – |
| `fontDisplay` | **Centauri** (unicase) | Ressorts/Kicker über Titeln, Abschnittslabels, Spaltenköpfe, Plaketten („KING“, „TEAM A“). Kurze Wörter, weit gesperrt (`letterSpacing` 1,6–3) | **Zahlen** (die `0` ist ein leeres Rechteck, die `2` kaum von `Z` zu unterscheiden); alles über ~16 Zeichen (bei 15 px ≈ 19 px je Zeichen → passt nicht in 390) |
| `fontSerif` | **Times New Roman** (System) | **Überschriften**: kursiv-fett für Screen-Titel und Abschnitte (`HEAD_SERIF`), aufrecht-fett für Kartentitel, Sheet-Titel, Namen in Teamkarten | Fließtext, Labels, Knöpfe, Zahlen |
| `fontCard` | **Libre Caslon Text** Regular, aufrecht | **nur** der Turniername auf der Live-Karte (laufend 28, schlank 19) und der Name auf der Cover-Vorschau (22) | alles andere; nie kursiv, nie fett |

- **Space Grotesk ist die einzige Textschrift.** Vorher teilten sich
  Inter (UI) und SF Pro (Vorspann) die Arbeit; zwei Grotesken
  nebeneinander sahen aus wie ein Versehen. Auf iOS **nicht** SF Pro als
  Textschrift nehmen.
- **Gewicht 700 ist das Maximum.** Im Web-Code stehen viele
  `fontWeight:800/900`; die fallen auf 700 zurück. In Swift nie
  `.heavy`/`.black` verwenden, sondern `.bold` (700).
- **Keine Kursive im Schnitt.** Space Grotesk hat keine Italic; die
  kursiven Standfirsts werden vom Browser schräggestellt (synthetisch,
  ~14°). In SwiftUI entspricht das `.italic()` auf einer Custom Font ohne
  Italic-Schnitt, iOS schrägt dann ebenfalls synthetisch. Das ist
  gewollt.
- **Turnier-Karten tragen keine Kursive** (Live-Karte, „Deine Spiele“,
  Schnellstarts, auch deren Unterzeilen).
- **Zwei Hausregeln sind auf Home bewusst gebrochen:** eine vierte
  Schrift nur dort nicht (Times ist inzwischen app-weit), aber Ziffern in
  Centauri auf der Event-Karte (Monat, Uhrzeit, ab 15 px gesetzt).
  Prüfen: die Zeile „AUGUST 2026“ muss bei 390 pt in die Karte passen;
  bei 20 px lief sie hinaus.
- **Auth-Screens** (Login, Registrierung, Bestätigung, Passwort): Titel
  in Centauri 22, `letterSpacing 0.02em`, `wordSpacing 0.12em`
  (`AUTH_H`, `App.jsx:540`). Mit den zuerst gewünschten −11 % klebten
  die Wörter zusammen („BALDIMAPP“). Dort nirgends Kursive.

### 2.2 Laufweite (Tracking)

- **Space Grotesk: −4 %**, und zwar **aus der eigenen Schriftgröße jedes
  Elements** (`--track:-0.04em`, angewendet per `:where(*)` in
  `theme.js:99`). Nur auf `body` gesetzt würde `-0.04em` einmal zu
  −0,64 px und so vererbt; eine 30-px-Zahl hätte dann nur −2 %.
- **Times: −1,1 %** (`[style*="--font-serif"] → -0.011em`,
  `theme.js:92`), **Caslon** ebenso.
- **Centauri: 0** plus das explizite `letterSpacing` der Stelle (meist
  1,6–3 pt).
- Ein **explizit gesetztes `letterSpacing` gewinnt immer** (z. B. `HEAD_SERIF`
  mit −0,6, große Zahlen mit −0,5 / −1).

SwiftUI: `.tracking()` erwartet Punkte. Deshalb Helfer, die aus der
Größe rechnen:

```swift
extension View {
  /// Space Grotesk, −4 % der Größe
  func sg(_ size: CGFloat, _ weight: Font.Weight = .regular) -> some View {
    font(.custom("SpaceGrotesk-Regular", size: size).weight(weight))   // Variable Font, s. 2.5
      .tracking(-0.04 * size)
  }
  func serif(_ size: CGFloat, italic: Bool = false, tracking: CGFloat? = nil) -> some View {
    font(.custom(italic ? "TimesNewRomanPS-BoldItalicMT" : "TimesNewRomanPS-BoldMT", size: size))
      .tracking(tracking ?? -0.011 * size)
  }
  func kicker(_ size: CGFloat = 11, spacing: CGFloat = 3, color: Color = .ritmo.o) -> some View {
    font(.custom("Centauri", size: size)).tracking(spacing).foregroundStyle(color)
  }
}
```

`.tracking` statt `.kerning`: Tracking verteilt den Abstand, ohne
Ligaturen zu zerreißen, und entspricht `letter-spacing`.

Zahlen: **immer** `.monospacedDigit()` (= `tabular-nums`). Das
`ui-monospace` der alten Timer/PINs ist raus.

### 2.3 Größen je Rolle (exakt aus dem Code)

| Rolle | Familie | Größe / Gewicht / Laufweite / Zeilenhöhe | Quelle |
|---|---|---|---|
| Home-Überschrift („Spielen.“, „Events“, „Deine Spiele“) | Times kursiv fett (`HEAD_SERIF`) | 40, ls −0,6, lh 1.0, Schatten `0 2 14 rgba(0,0,0,.45)` | `App.jsx:2478` |
| Screen-Titel (`ScreenHeader`) | Times kursiv fett | 38 (Turnier-Play 28 via `titleFs`), lh 1.08 | `App.jsx:2505` |
| Profil-Name | Times kursiv fett | 64 / 52 / 42 (≤ 8 / ≤ 12 / länger Zeichen), lh 1.02 | `App.jsx:3463` |
| Endstand Siegername | Times kursiv fett | 88 bis 6 Zeichen, dann 68 / 52 / 42; ls −2 über 60 sonst −1; lh .95 | `App.jsx:15768` |
| Profil-Unterseite Schlagzeile | Times kursiv fett | 52–64 | `ProfileSub` |
| Assistent-Schritt-Titel / Kapitel-Titel | Times kursiv fett | 34, lh 1.05 / 1.08 | `App.jsx:9225`, `:21184` |
| Dialog-Titel („Setzen aus.“) | Times kursiv fett | 30 | `App.jsx:15618` |
| `SectionRule` | Times kursiv fett | 25, ls −0,3, lh 1.1 | `App.jsx:2567` |
| `RulesH` (Zwischentitel Bibel) | Times kursiv fett | 24 | `App.jsx:21071` |
| Sheet-Titel | Times aufrecht fett | 24, lh 1.15 | z. B. `App.jsx:7835` |
| Court-Karten-Titel | Times aufrecht fett | 24, lh 1.1 | `App.jsx:13436` |
| Home-Spielen-Label unter Kreis | Times aufrecht fett | 22 | `App.jsx:4960` |
| Hub-Karten-Titel | Times aufrecht fett | 22, lh 1.1 | `App.jsx:20672` |
| Kartentitel allgemein, `SettingsSection`-Eyebrow | Times aufrecht fett / kursiv | 21 | `App.jsx:9228`, `:17075` |
| Inhaltsverzeichnis-Titel (`WissenList`) | Times aufrecht fett | 20, lh 1.2 | `App.jsx:21521` |
| Kapitelnummer „01“ | Times kursiv fett, Orange | 30, lh 1.0, Breite 38 | `App.jsx:21516` |
| Teamname in Teamkarte | Times aufrecht fett | 20 | `App.jsx:9030` |
| `RulesDef` Begriff | Times aufrecht fett | 18, lh 1.25 | `App.jsx:21095` |
| Ressort über Screen-Titel | Centauri, Orange | 11, ls 3, lh 1 | `App.jsx:2534` |
| Ressort Assistent / Endstand „SIEGER“ / „Aufschlag“ | Centauri, Orange | 12, ls 2.4–2.8 | `App.jsx:9289`, `:13045` |
| Ressort in Sheets (`QuickSheet`) | Centauri, Orange | 10, ls 1.8 | `App.jsx:8259` |
| Ressort Live-Karte (Format) | Centauri, Orange | 10.5, ls 2.2 | `App.jsx:16018` |
| Label „TEAM A/B“, „GESAMT“ über Reglern | Centauri, `t2` | 10.5 / 10, ls 2 | `App.jsx:13540` |
| Kopf „Team A/B“ im Raster | Centauri, `t3` | 8.5, ls .6 | `App.jsx:12432` |
| Zähler-Label („SPIELER“) | Centauri, `t3` | 10, ls 1.6 | `App.jsx:8211` |
| Plakette „KING“ | Centauri, Orange | 9.5, ls 1.6 | `App.jsx:13454` |
| Standfirst (Vorspann unter Titel) | Space Grotesk 400 kursiv, `t2` | 15, lh 1.45, Schatten `0 1 8 rgba(0,0,0,.45)` | `App.jsx:2545` |
| Standfirst Assistent | Space Grotesk kursiv, `t2` | 14, lh 1.5 | `App.jsx:9226` |
| Fließtext Bibel (`RulesP`, `RulesUl`) | Space Grotesk 400, `t1` @ 86 % | 15, lh 1.65 / 1.6 | `App.jsx:21075` |
| Unterzeile/Meta | Space Grotesk, `t2`/`t3` | 12.5–13 | überall |
| Kleinhinweis | Space Grotesk, `t3` | 11–12 | |
| Tab-Label | Space Grotesk 600, ls 0 | 10, lh 1.2 | `App.jsx:2913` |
| Knopf breit (Bestätigen, Hauptweg) | Space Grotesk 700 | 16, Padding 14 × 16, Pille | `App.jsx:13557` |
| Knopf Sheet „Fertig“ | Space Grotesk 700 | 14.5, Padding 13, Radius 13 | `App.jsx:8269` |
| Tabellen-Name (`LbRow`) | Space Grotesk 600 | 16 | `App.jsx:8383` |
| Tabellen-Platz | Space Grotesk **300** | 24, lh 1 | `App.jsx:8379` |
| Wertung (`LbScore`) | Space Grotesk **300** | 28 (klein: 17/500), Einheit 10/600 | `App.jsx:8401` |
| Spielstand auf Court-Karte | Space Grotesk 300 | 42, ls −1 | `App.jsx:13398` |
| Timer laufend | Space Grotesk 300, Orange | 46, ls −0,5 | `App.jsx:7480` |
| Rundendauer / Zeitablesung | Space Grotesk 400, Orange | 41 (`RL_TIME_FS`), ls −0,5 | `App.jsx:6964` |
| Zähler (`CountControl`) | Space Grotesk 700 (Code 800) | 52, ls −1 | `App.jsx:8209` |
| Profil-Level | Space Grotesk 300 | 104, ls −0,05 em, lh .9 | `App.jsx:3514` |
| `ProfileTrio` | Space Grotesk 300 | 30 / Label 12.5 | `App.jsx:3320` |
| Endstand-Kacheln | Space Grotesk 300 | 34 / Label 11.5 | `App.jsx:15782` |
| `MatchCard` Satzzellen | Space Grotesk 300 | 22, Breite 34 rechtsbündig | `App.jsx:3826` |
| Kugel-Nummer (`GlassOrb`) | Space Grotesk 700 | `size × .42` (1 Zeichen) bzw. `× .36` (2+) | `App.jsx:2342` |
| Auth-Titel | Centauri | 22, ls 0.02 em | `App.jsx:540` |

**Dynamic Type.** Das Web skaliert nicht. Auf iOS die Größen per
`@ScaledMetric(relativeTo:)` mitwachsen lassen, aber nur für Fließtext,
Unterzeilen und Knöpfe. Titel, Zahlen in Anzeigetafeln, Kugeln und alles
auf festen Rastern (Court-Karte, Timer-Kapsel) bleiben fest oder
wachsen gedeckelt (`.dynamicTypeSize(...DynamicTypeSize.xxLarge)`), sonst
brechen die 390-pt-Grenzen aus Abschnitt 3.

### 2.4 Schriftdateien, Herkunft, Lizenz

| Familie | Im Repo | Für iOS nehmen | Lizenz |
|---|---|---|---|
| Space Grotesk | npm `@fontsource/space-grotesk` (woff2/woff 300–700, latin + latin-ext), importiert in `src/main.jsx:11–15`; zusätzlich TTF-Teilmengen `src/fonts/pdf/sg-light.ttf`, `sg-regular.ttf`, `sg-bold.ttf` (nur Latin-1 + Latin Extended-A, nur 300/400/700, erzeugt von `tools/make-pdf-fonts.py`) | **Nicht** die PDF-Teilmengen (500/600 fehlen, Zeichensatz beschnitten). Vollständige TTF von Google Fonts (`SpaceGrotesk[wght].ttf`, Variable Font 300–700) oder die statischen Schnitte `SpaceGrotesk-Light/Regular/Medium/SemiBold/Bold.ttf` | SIL Open Font License 1.1 – Einbetten in Apps erlaubt; `OFL.txt` mit ausliefern (Einstellungen → Rechtliches → Lizenzen) |
| Centauri | `src/fonts/centauri.ttf` und `.woff2` (**erweiterte** Fassung mit Ä Ö Ü ä ö ü ß – — … + × „ " ', erzeugt von `tools/extend-centauri.py`); `src/fonts/centauri.css` | `src/fonts/centauri.ttf` direkt. **Nicht** das Original aus dem Netz: dem fehlen die Umlaute, jede zweite Überschrift fiele mitten im Wort auf die Ersatzschrift | **ungeklärt.** Aus einem Free-Font-Portal, `fsType = 8` (editable embedding). Vor dem App-Store-Launch Herkunft und eine App-/Embedding-Lizenz beim Urheber klären (`src/fonts/README.md`). Bis dahin als Risiko führen |
| Libre Caslon Text | `src/fonts/caslon/caslon-regular-latin.woff2`, `…-latin-ext.woff2`, `OFL.txt`; `src/fonts/caslon.css` meldet den Schnitt für 100–900 | TTF von Google Fonts („Libre Caslon Text“, Regular). woff2 lädt iOS nicht als App-Font; alternativ woff2 → TTF konvertieren (`fonttools ttLib.woff2 decompress`) | OFL 1.1, `src/fonts/caslon/OFL.txt` |
| Times New Roman | nicht im Repo, Systemschrift | iOS hat sie eingebaut: PostScript-Namen `TimesNewRomanPS-BoldMT`, `TimesNewRomanPS-BoldItalicMT`, `TimesNewRomanPSMT`, `TimesNewRomanPS-ItalicMT` | Systemschrift, keine Einbettung nötig |

Weiterhin **nicht** in Centauri enthalten: `→ ✓ € @ $ * ~` und
Akzentbuchstaben (`í`, `é`). Im Web fallen die zeichenweise auf Space
Grotesk zurück. Auf iOS passiert das auch (Core Text Font Fallback),
aber auf die Systemschrift, nicht auf Space Grotesk. Deshalb: in
Centauri-Texten keine solchen Zeichen setzen; falls nötig
`UIFontDescriptor` mit `cascadeList` auf Space Grotesk anlegen.

**Einbinden in Xcode:**

1. TTFs nach `Resources/Fonts/` kopieren, Target-Mitgliedschaft setzen.
2. `Info.plist` → `UIAppFonts` (Fonts provided by application):
   `SpaceGrotesk-Light.ttf`, `SpaceGrotesk-Regular.ttf`,
   `SpaceGrotesk-Medium.ttf`, `SpaceGrotesk-SemiBold.ttf`,
   `SpaceGrotesk-Bold.ttf`, `centauri.ttf`, `LibreCaslonText-Regular.ttf`.
3. PostScript-Namen prüfen (einmal beim Start loggen:
   `UIFont.familyNames.flatMap(UIFont.fontNames(forFamilyName:))`) und als
   Konstanten in `Fonts.swift` ablegen. Nie Familiennamen hart in Views.
4. Caslon nie mit `.weight(.bold)` verwenden: es gibt nur Regular, iOS
   würde synthetisch verfetten (im Web dieselbe Falle, deshalb 100–900
   gemeldet).

### 2.5 Font-Tokens in Swift

```swift
enum RitmoFont {
  static func sans(_ size: CGFloat, _ w: Font.Weight = .regular) -> Font {
    let name: String = switch w {
      case .light, .thin, .ultraLight: "SpaceGrotesk-Light"
      case .medium: "SpaceGrotesk-Medium"
      case .semibold: "SpaceGrotesk-SemiBold"
      case .bold, .heavy, .black: "SpaceGrotesk-Bold"     // 700 ist das Maximum
      default: "SpaceGrotesk-Regular"
    }
    return .custom(name, size: size)
  }
  static func display(_ size: CGFloat) -> Font { .custom("Centauri", size: size) }
  static func serif(_ size: CGFloat, italic: Bool) -> Font {
    .custom(italic ? "TimesNewRomanPS-BoldItalicMT" : "TimesNewRomanPS-BoldMT", size: size)
  }
  static func card(_ size: CGFloat) -> Font { .custom("LibreCaslonText-Regular", size: size) }
}
/// HEAD_SERIF als ViewModifier: Times kursiv fett 40, ls −0,6, Schatten
struct HeadSerif: ViewModifier {
  var size: CGFloat = 40; var tracking: CGFloat = -0.6
  func body(content: Content) -> some View {
    content.font(RitmoFont.serif(size, italic: true)).tracking(tracking)
      .foregroundStyle(Color.ritmo.t1)
      .shadow(color: .black.opacity(0.45), radius: 7, y: 2)   // 0 2 14 → radius ≈ blur/2
  }
}
```

CSS-Schatten `0 Y B rgba` → SwiftUI `.shadow(color:, radius: B/2, y: Y)`
(SwiftUI-Radius ist etwa die halbe CSS-Unschärfe).

---

## 3. Raster und Abstände

Ein Maß für alle Screens, damit beim Tab-Wechsel nichts springt.

| Maß | Wert | Anmerkung |
|---|---|---|
| **Seitenrand** | **22** | Inhalt, Karten und Überschriften auf derselben Kante. `ScreenHeader` setzt seine Texte auf 9 + 13 = 22 (vorher 19: die Schlagzeile stand 3 pt links neben den Karten). Ausnahmen: Home 20 (`App.jsx:4979`), Sheets 18, Knopfleiste 24 |
| Schriftzug oben | Mitte bei Safe-Area + 38 | auf **allen** Tabs auf Höhe der Startseite. Screens mit `ScreenHeader` beginnen bei `safeTop + 18`, nicht +60 (vorher sprang der Kopf beim Wechsel von Home um gut 40 nach unten) |
| Schriftzug | `ritmo-lettering.png`, Breite 150, Höhe auto (720 × 120 → 25) | Zeilenhöhe min. 40, `marginLeft 2` |
| Kopf-Abstände | Schriftzug → Ressort **18**, Ressort → Titel **9** (ohne Ressort 16, bei kleinem Titel 8), Titel → Haarlinie **12**, Haarlinie → Vorspann **10** (ohne Haarlinie 6), danach **24** bis zum Inhalt (`pad`) | `App.jsx:2505–2551` |
| Orange Haarlinie | 34 × 1, Radius 1, Verlauf `o → transparent` | unter dem Titel |
| `SectionRule` | 30 davor, 16 danach, Zeile min. 28 hoch, Haarlinie 1 pt `glassSep` **10 unter** dem Label, volle Breite | Die Linie steht bewusst *unter* der Zeile: inline schrumpfte sie zum Stummel, sobald Label lang und eine Aktion daneben war |
| Karten-Innenabstand | mindestens 16 | `HubBigCard` 20 / 18, Match-Karten im Verlauf 16 / 18, Court-Karte 14 / 16 / 16, Settings 18 / 18 / 6 |
| Karten-Radien | 16 (Settings), 18 (Teamkarte, Raster), 20 (Standard: Hub, Live schlank, MatchCard, Modals, Sheets oben), 22 (Assistent-Kacheln, Listen-Glas), 24 (Court-Karte), 26 (Live-Karte laufend, Pause-Dialog) | |
| Radius-Skala (Tokens) | `--r-sm 10`, `--r-md 12`, `--r-lg 16`, `--r-xl 22`, `--r-pill 999` | `theme.js:893–897`. Auf iOS `RoundedRectangle(cornerRadius:, style: .continuous)` |
| Schatten-Skala | `--shadow-sm 0 1 2 rgba(0,0,0,.12)`, `--shadow-md 0 6 16 .16`, `--shadow-lg 0 12 32 .26` | „Trennung über Material/Haarlinie, Schatten nur als weiche Andeutung“ |
| Tab-Leiste / Knopfleiste | Höhe **62** (`NAV_H`), eingeklappt Kreis **52** (`NAV_MINI`), Abstand unten `safeBottom × 0.5 + 8` (`BAR_BOTTOM`, iPhone ≈ 25) | `App.jsx:2630–2633`. Beide auf derselben Mittellinie |
| Knöpfe in der Knopfleiste | 48 rund, Lücke 10, Rand 24 → 5 Knöpfe + Home = 328 von 342 bei 390 | sechster passt nicht |
| Scroll-Ende | unten 140 Polster über der Leiste (`WissenList`) | Inhalt läuft unter die Leiste |
| Mindest-Trefferfläche | 44 × 44 (Apple-HIG) | Web hat 30er Stifte und 26er ×; auf iOS die Trefferfläche per `.contentShape(Rectangle().inset(by: -7))` auf 44 vergrößern, Optik bleiben lassen |

SwiftUI:

```swift
enum Spacing {
  static let page: CGFloat = 22
  static let headerTop: CGFloat = 18          // + safeAreaInsets.top
  static let ruleBefore: CGFloat = 30, ruleAfter: CGFloat = 16, ruleGap: CGFloat = 10
  static let navH: CGFloat = 62, navMini: CGFloat = 52
  static func barBottom(_ safe: CGFloat) -> CGFloat { safe * 0.5 + 8 }
}
```

---

## 4. Material

Drei Materialien, streng getrennt nach Ebene:

| Ebene | Material | Wo |
|---|---|---|
| Inhalt | **`GLASS`** – klares Glas, kein Blur | Karten, Listen, Kacheln, Modals |
| Steuerung, schwebt über Inhalt | **Liquid Glass** – Lichtbrechung am Rand | Tab-Leiste, Knöpfe der Knopfleiste, `GlassCircle`, Werkzeug-Kapsel |
| Leistenunterlage | **`BarBlur`** – nur Abdunkeln, kein Blur | Band unter Tab-/Knopfleiste |

„Glas gehört auf das, was über dem Inhalt schwebt, nicht auf den Inhalt.
Glas auf Glas erst recht nicht.“ Das ist auch Apples Regel für
Liquid Glass in iOS 26.

### 4.1 `GLASS` – Inhaltskarten (`App.jsx:2474`)

```
background: rgba(255,255,255,.06)
border:     1px solid rgba(255,255,255,.22)
boxShadow:  0 4px 16px rgba(0,0,0,.18), 0 8px 28px rgba(0,0,0,.14)
```

- **Kein `backdrop-filter`, kein Blur, kein grauer Fill, kein Glow.** Der
  innere Lichtsaum (zwei inset-Schatten) ist entfernt; er stand als Glow
  um jede Fläche.
- Warum klar: so sieht das Material der Home-Karten in der installierten
  iPhone-PWA aus (WebKit wendet den SVG-Verzerrungsfilter nicht an,
  übrig bleiben 6 % Weiß + Haarlinie). Eine Zeit lang trug `GLASS` Blur
  24 + Tönung; auf dem Telefon stand das als grauer Fill neben den
  klaren Home-Karten. Ohne Blur kostet eine Fläche beim Scrollen nichts.
- **Gedrückt**: Grund wechselt auf `glassHi` (`rgba(255,255,255,.10)`),
  beim Loslassen zurück (im Code auf `T.glass`, `App.jsx:20665`).
- **Gewählt** (Auswahlkarte): Rahmen 1,5 `o` + Schein
  `0 0 22px oGlow` **zusätzlich** zu den beiden Schatten – wer
  `boxShadow` setzt, hängt `GLASS.boxShadow` an, statt ihn zu ersetzen
  (sonst fehlt der Schatten genau an der gewählten Karte).
- Trenner in Glaslisten: 1 pt `glassSep`.

SwiftUI:

```swift
struct GlassCard: ViewModifier {
  var radius: CGFloat = 20; var selected = false
  func body(content: Content) -> some View {
    content
      .background(Color.white.opacity(0.06), in: .rect(cornerRadius: radius, style: .continuous))
      .overlay(RoundedRectangle(cornerRadius: radius, style: .continuous)
        .strokeBorder(selected ? Color.ritmo.o : .white.opacity(0.22), lineWidth: selected ? 1.5 : 1))
      .shadow(color: .black.opacity(0.18), radius: 8, y: 4)
      .shadow(color: .black.opacity(0.14), radius: 14, y: 8)
      .shadow(color: selected ? Color.ritmo.oGlow : .clear, radius: 11)
  }
}
```

**Nicht** `.ultraThinMaterial` und **nicht** `.glassEffect()` für
Inhaltskarten.

### 4.2 Liquid Glass im Web (`src/liquidGlass.jsx`) – wie es gebaut ist

Nur zum Verständnis; auf iOS 26 liefert das System das Material selbst
(4.3). Der Algorithmus ist hier vollständig beschrieben, falls ein
eigener Shader-Weg für iOS 17–25 gewollt ist.

**Displacement-Map je Form** (`makeGlassMap(w,h,r,{bezel=16,curve=2.2})`,
`liquidGlass.jsx:35–64`):

1. Canvas in doppelter Auflösung (`DPR = 2`), jedes Pixel startet bei
   R = G = B = 128 (neutral, keine Verschiebung), A = 255.
2. Für jedes Pixel die vorzeichenbehaftete Distanz zur abgerundeten
   Rechteckkontur (SDF): `q = |p| − (halbe Größe − r)`;
   `sdf = |max(q,0)| + min(max(qx,qy),0) − r`. Außerhalb (`sdf > 0`):
   neutral lassen.
3. Innenabstand `dist = −sdf`. Nur im **Randband** `dist < bezel` wird
   verschoben.
4. Normale: in den Ecken `(ox,oy)/|o|`, an geraden Kanten `(±1,0)` bzw.
   `(0,±1)`, Vorzeichen nach Quadrant.
5. Stärke `m = (1 − dist/bezel)^curve` (curve 2.2 → stark an der Kante,
   weich nach innen).
6. `R = 128 − nx·m·127`, `G = 128 − ny·m·127`. Das heißt: am Rand wird
   **nach innen** gesampelt, die Kante wirkt wie eine gewölbte Linse.
7. Cache nach `w|h|r|bezel|curve`, max. 60 Einträge.

**SVG-Filterkette** pro Glasfläche (`liquidGlass.jsx:133–149`):

```
feImage(map) → "map"
feGaussianBlur(SourceGraphic, σ = frost [1.6]) → "frost"           // Mattierung
feDisplacementMap(frost, map, scale)        → dR                    // Rot
feDisplacementMap(frost, map, scale × 1.14) → dG                    // Grün
feDisplacementMap(frost, map, scale × 1.28) → dB                    // Blau  → chromatische Aberration
Kanal-Isolation per feColorMatrix, dann feBlend screen R+G, dann +B
feColorMatrix saturate 1.35
```

**Parameter je Stelle:**

| Stelle | radius | bezel | scale | frost |
|---|---|---|---|---|
| Tab-Kapsel / Suchkreis (r = 31) | 31 bzw. 999 | 20 (r ≥ 28) | 50 | 1.6 |
| eingeklappter Kreis (r = 26) | 26 | 16 | 40 | 1.6 |
| Knopfleiste: Home, FABs, Werkzeug-Kapsel, Mitte-Pille | 999 | 14 | 34 | 1.6 |
| `GlassCircle(size)` | 999 | `round(size × .26)` | `round(size × .55)` | 1.6 |

**Zwei Wege je Engine:** Chromium bricht per `backdrop-filter:url(#…)`
alles dahinter. WebKit (jedes iPhone) kann das nicht; dort liegt im
Randband eine **Kopie der Foto-Ebene** des Screens mit `filter:url(#…)`,
die Mitte ist ein normaler `blur(1.6px) saturate(135%)`. Ohne Foto-Ebene:
reines Mattglas. **Regel:** kein `backdrop-filter`, `filter`,
`opacity < 1` oder `mask` an einem Vorfahren des Glases – so ein Vorfahre
wird zur Backdrop-Wurzel, und die Brechung sähe nur noch ihn. Auf iOS 26
gilt sinngemäß dasselbe: keine `.compositingGroup()`/`.drawingGroup()`
oder Opacity-Container um `.glassEffect`-Views.

**Haut `.lg-skin`** (`theme.js:1023–1039`) über der Brechung:

```
background: radial-gradient(120% 80% at 30% -20%, rgba(255,255,255,.18), transparent 55%),
            rgba(255,255,255,.07)
box-shadow: inset 0  1px 0   rgba(255,255,255,.55),     // Spiegelkante oben
            inset 0 -1px 1px rgba(255,255,255,.16),     // schwächer unten
            inset 0  0   0 .5px rgba(255,255,255,.32),  // Haarlinie
            inset 0 -10px 18px -12px rgba(0,0,0,.35)    // Schatten innen unten
::before Rand 1 px: linear-gradient(140deg, rgba(255,255,255,.85), .08 34 %, 0 62 %, .45)
```

Knopf in der Leiste außen: `0 8px 24px rgba(0,0,0,.22)`.

**Spiegelkante der Tab-Leiste `.lg-rim`** (`theme.js:1112–1130`): 1,25 pt
Rand als `conic-gradient(from var(--lg-a,215deg))` mit den Stops
`0° weiß .95 · 22° rgba(150,205,255,.55) · 70° weiß .06 ·
120° rgba(255,150,215,.38) · 172° weiß .7 · 198° rgba(255,226,150,.45) ·
250° weiß .05 · 305° rgba(130,255,225,.4) · 360° weiß .95`, Deckkraft .8.
Beim Ziehen über die Tabs setzt die Leiste `--lg-a = 150° + f·130°` und
`--lg-x = f·100 %` (f = Fingerposition 0…1): das Licht wandert mit.
**`.lg-spec`**: `radial-gradient(120% 70% at x -10%, weiß .16, transparent 60%)`
+ `radial-gradient(90% 40% at (100%−x) 115%, weiß .08, transparent 70%)`,
`mix-blend-mode: screen`.

**Bedienungshilfen:** reduzierte Transparenz → Brechung aus, Haut
`rgba(28,28,30,.96)`; erhöhter Kontrast → Haut `rgba(255,255,255,.22)`,
Kante 1,5 pt.

### 4.3 Liquid Glass auf iOS 26: Systemmaterial

Auf iOS 26 **nicht nachbauen, sondern das System nehmen**. Das System
liefert Brechung, Spiegelkante, Dispersion, Interaktion (Linse beim
Drücken) und alle Bedienungshilfen-Varianten.

| Web | iOS 26 |
|---|---|
| Tab-Leiste (`TabBar`) | **System-`TabView`** mit `Tab`-API. Suche als `Tab(role: .search)` (steht automatisch als eigener Kreis rechts, wie im Web nachgebaut). Einklappen: `.tabBarMinimizeBehavior(.onScrollDown)` – exakt das Verhalten von `navStore`. Akzent: `.tint(Color.ritmo.o)` |
| Knopf der Knopfleiste (48 rund) | `Button { } label: { Image… }.buttonStyle(.glass)` mit `.buttonBorderShape(.circle)` und `.controlSize(.large)`, oder freie View + `.glassEffect(.regular.interactive(), in: .circle)` |
| Mitte-Pille „Platzkarte“ | `.glassEffect(.regular.interactive(), in: .capsule)`; aktiv (offen) **ohne** Glas: weiß gefüllt, schwarzer Glyph |
| Werkzeug-Fach (Kapsel wächst aus dem Schalter) | `GlassEffectContainer(spacing: 8)` + `.glassEffectID("tray", in: ns)` auf Schalter und Werkzeugen; beim Öffnen erscheinen die Werkzeuge im selben Container, das System morpht die Formen ineinander. Alternativ eine Kapsel mit animierter Breite (07, `MatchBar`) |
| `GlassCircle` (Home: Match/Turnier, Glocke, Menü) | `.glassEffect(.regular.interactive(), in: .circle)` |
| Hauptweg-Knopf auf Glas | `.buttonStyle(.glassProminent)` mit `.tint(.ritmo.o)` nur dort, wo im Web ein oranger Knopf auf der Leiste sitzt (Weiter-Pfeil) |
| Mehrere Glasknöpfe nebeneinander | immer in **einen** `GlassEffectContainer`, sonst sampelt Glas Glas |

Regeln:

- `.glassEffect` gehört nur auf die Steuerungsebene. Inhaltskarten
  bleiben `GlassCard` (4.1).
- Kein Glas auf Glas: Knöpfe **in** einer Glaskapsel tragen kein eigenes
  Glas (`btn.plain` im Web), nur den Glyph.
- Glyphen auf Glas weiß (`t1`); aktiv/Status orange.
- Reduzierte Transparenz, erhöhter Kontrast, reduzierte Bewegung
  behandelt das System selbst.

### 4.4 Rückfall für iOS 17–25

`if #available(iOS 26, *) { … } else { … }` in einem einzigen Modifier
kapseln (`.ritmoGlass(in: shape)`), damit Views nichts davon wissen.

```swift
extension View {
  @ViewBuilder func ritmoGlass<S: InsettableShape>(in shape: S, interactive: Bool = true) -> some View {
    if #available(iOS 26, *) {
      self.glassEffect(interactive ? .regular.interactive() : .regular, in: shape)
    } else {
      self.background(.ultraThinMaterial, in: shape)                    // Blur + Sättigung
        .background(Color.white.opacity(0.07), in: shape)              // .lg-skin Grundton
        .overlay(shape.strokeBorder(LinearGradient(                    // Spiegelkante 140°
            stops: [.init(color: .white.opacity(0.85), location: 0),
                    .init(color: .white.opacity(0.08), location: 0.34),
                    .init(color: .white.opacity(0.0),  location: 0.62),
                    .init(color: .white.opacity(0.45), location: 1)],
            startPoint: .topLeading, endPoint: .bottomTrailing), lineWidth: 1))
        .shadow(color: .black.opacity(0.22), radius: 12, y: 8)
    }
  }
}
```

Für die Tab-Leiste unter iOS 26 die normale `TabView` verwenden; sie
sieht auf iOS 17/18 automatisch wie die Systemleiste der jeweiligen
Version aus. Das Einklappen gibt es dort nicht; das ist akzeptiert (kein
Nachbau des Web-`navStore` für alte Systeme).

Optional, falls auf iOS 17–25 echte Kantenbrechung gewünscht ist: der
Algorithmus aus 4.2 als Metal-`[[stitchable]]`-Shader mit
`.layerEffect(ShaderLibrary.glassRefract(.float2(size), .float(radius),
.float(bezel), .float(scale)), maxSampleOffset: CGSize(width: scale,
height: scale))` auf einer Kopie des Hintergrundfotos. Nicht in Phase 0.

### 4.5 `BarBlur` – Unterlage der Leisten (`theme.js:1155–1165`)

```
Höhe:  safeBottom + 104, unten bündig, über die Unterkante hinaus
Grund: linear-gradient(to bottom, transparent 0 %, rgba(0,0,0,.12) 60 %, rgba(0,0,0,.24) 100 %)
Maske: linear-gradient(to bottom, transparent 0 %, #000 55 %)
```

**Kein Blur.** Das Glas soll scharfen Inhalt brechen, nicht Matsch.
Auf iOS 26 übernimmt das der System-Scroll-Edge-Effekt
(`.scrollEdgeEffectStyle(.soft, for: .bottom)`); auf älteren Systemen
ein `LinearGradient` in `.safeAreaInset(edge: .bottom)`.

**`BottomFade`** (Verlauf in `--bg`) gibt es nur auf Screens **ohne**
Foto. Auf Foto-Screens stünde er als dunkler Balken über der Tab-Leiste.

---

## 5. Foto-Hintergründe

### 5.1 `PhotoBackdrop` (`App.jsx:2481`)

Fast jeder Screen steht auf dem Foto der Startseite
(`public/assets/home-bg.jpg`):

- Bild: `object-fit: cover`, Ausschnitt `object-position 50% 30%`.
- Darüber fester Verlauf (oben und unten dunkler, damit Kopf und Leiste
  auf jedem Ausschnitt lesbar bleiben):
  `linear-gradient(180deg, rgba(0,0,0,.42) 0%, rgba(0,0,0,.18) 34%, rgba(0,0,0,.28) 70%, rgba(0,0,0,.62) 100%)`.
- Darüber optional `rgba(0,0,0,dim)` vollflächig.
- `position: fixed`, `zIndex: -1`, über die Safe-Areas hinaus (unten um
  `safeTop + safeBottom` länger), `aria-hidden`. Der Screen-Rahmen
  braucht `isolation: isolate` (`PHOTO_ROOT`), sonst rutscht das Foto
  hinter den Grund.

**`dim` je Screen** (aus dem Code gelesen):

| dim | Screens |
|---|---|
| 0 | Home, Profil-Seiten (Standard-Wallpaper), Live, Suche, Bibel, Turnier-Hub, Konfigurator (`TournamentSetup`), Lobby, Einstellungen + Unterseiten, RITMO Post, App-FAQ, Bald-Seiten, Profil bearbeiten, Match-Präferenzen, Single-Match-Setup, Regelwerk-/Journey-Inhaltsverzeichnis, Spielstile-Liste, `WissenLanding`, RITMO-DNA-Seite |
| .2 | Beta-Landing |
| .25 | Beitreten, Teilnehmeransicht |
| .3 | Endstand (`TournamentLeaderboard`; CLAUDE.md nennt .2, der Code setzt .3 – Code gilt) |
| .32 | laufendes Turnier, Single-Match-Scoreboard (Hochformat) |
| .35 | Splash ohne Video („Skip Intro“), Beta-Pause |
| .38 | Kapitelseiten Regelwerk/Journey (`ChapterPager`, `RulesDetailLayout`) – hier wird gelesen |
| .45 | Turnier-Assistent, Onboarding (`Welcome`) |
| .5 | Turnier-Start-Vorhang, Platzkarten-Overlay im laufenden Turnier |
| .55 | Spielzug-Simulator |
| .58 | Bildschirm-Anzeige (`?display=`) |
| .62 | Match-Vollbild (`bigScreen`) – dort zählen nur die Zahlen |

Faustregel: Hubs 0, Lesen ~.38, Arbeiten .32–.45, Vollbild-Zahlen ≥ .58.

SwiftUI:

```swift
struct PhotoBackdrop: View {
  var dim: Double = 0
  var body: some View {
    GeometryReader { g in
      Image("home-bg").resizable().scaledToFill()
        .frame(width: g.size.width, height: g.size.height, alignment: UnitPoint(x: 0.5, y: 0.3))
        .clipped()
        .overlay(LinearGradient(stops: [
          .init(color: .black.opacity(0.42), location: 0), .init(color: .black.opacity(0.18), location: 0.34),
          .init(color: .black.opacity(0.28), location: 0.70), .init(color: .black.opacity(0.62), location: 1)],
          startPoint: .top, endPoint: .bottom))
        .overlay(Color.black.opacity(dim))
    }
    .ignoresSafeArea()
    .accessibilityHidden(true)
  }
}
// Nutzung: .background { PhotoBackdrop(dim: 0.32) }  – nie im Scroll-Inhalt
```

Das Foto steht **still**, auch beim Screenwechsel (nur der Inhalt blendet
ein, siehe 6.2). Bei einem `NavigationStack` das Foto deshalb **unter**
den Stack legen (gemeinsamer Hintergrund) und die Ziel-Views mit
`.containerBackground(.clear, for: .navigation)` (iOS 18) bzw.
`.toolbarBackground(.hidden)` + klarem Hintergrund bauen. So gleitet nur
der Inhalt.

### 5.2 Profil-Hintergründe (`src/wallpapers.js`)

Nur Profil und seine drei Unterseiten. Gewählt im `WallpaperSheet`
(Tipp aufs Profilbild → „Hintergrund ändern“), gespeichert als
`profile.wallpaper`.

| id | Name | Unterzeile | Korn (Deckkraft) | Hintergrund (CSS) |
|---|---|---|---|---|
| `foto` | Foto | Standard · die Startseite | 0 | `PhotoBackdrop` ohne dim |
| `glut` | Glut | Verlauf · Korn | .38 | `radial-gradient(120% 70% at 30% 110%, #ff7a1a 0%, #a8360c 28%, #2a0d06 58%, #0b0b0c 80%)` |
| `nightcourt` | Night Court | Verlauf · Korn | .32 | `radial-gradient(90% 60% at 80% 0%, #2f5bff 0%, #13256e 35%, #070b1f 75%), #070b1f` |
| `rasen` | Kunstrasen | Verlauf · Korn | .34 | `linear-gradient(200deg, #1f7a5a 0%, #0e3a2c 45%, #06120e 100%)` |
| `abendrot` | Abendrot | Verlauf · Korn | .36 | `radial-gradient(80% 55% at 85% 15%, #ff8a3d 0%, transparent 60%), radial-gradient(90% 70% at 10% 60%, #7a2a6b 0%, transparent 65%), linear-gradient(180deg, #2a1033, #0d0710)` |
| `graphit` | Graphit | Nur Korn | .45 | `linear-gradient(180deg, #2a2b2e, #141416 60%, #0b0b0c)` |
| `sand` | Sandplatz | Verlauf · Korn | .4 | `radial-gradient(100% 60% at 50% 0%, #c98a4a 0%, #7a4a22 40%, #25150a 80%)` |
| `flutlicht` | Flutlicht | Verlauf · Korn | .3 | `radial-gradient(60% 40% at 50% -5%, rgba(255,255,255,.55) 0%, rgba(190,215,255,.18) 35%, transparent 70%), linear-gradient(180deg, #151a24, #08090c)` |

Unbekannte id → `foto`. Jeder Verlauf ist dunkel genug für weiße Schrift
und Glas; wer einen neuen anlegt, prüft das große Level (104 pt) darauf.
Die Hex-Werte sind Bildinhalt, keine Rollenfarben.

**Korn** (`GRAIN_URL`, `wallpapers.js:31`): SVG-Rauschen, Kachel
240 × 240, nahtlos: `feTurbulence type=fractalNoise baseFrequency=.85
numOctaves=3 stitchTiles=stitch`, dann
`feColorMatrix 0 0 0 0 .5 / 0 0 0 0 .5 / 0 0 0 0 .5 / 0 0 0 1.2 -.1`
(grau 50 %, Alpha = 1,2·Rauschen − 0,1), gelegt mit
`mix-blend-mode: overlay` und der Deckkraft aus der Tabelle.

iOS: einmalig eine 240 × 240-PNG mit diesem Rauschen erzeugen
(`grain.png` im Asset Catalog, z. B. mit CoreImage `CIRandomGenerator`
→ Graustufen → Kontrast) und als `Image("grain").resizable(resizingMode:
.tile).blendMode(.overlay).opacity(grain)` über den Verlauf legen.

---

## 6. Bewegung

Ein System, nicht dreißig Einzelfälle.

### 6.1 Kurven-Tokens (`theme.js:871–890`)

| Token | cubic-bezier | Wofür | SwiftUI |
|---|---|---|---|
| `--ease-out-quint` | `(.22, 1, .36, 1)` | **alles, was hereinkommt** (Screens, `.fu`, `.fi`, Fly-in) | `.timingCurve(0.22, 1, 0.36, 1, duration: d)` |
| `--ease-ios` | `(.32, .72, 0, 1)` | **Sheets, Wisch-Gesten** (Einfahren, Zurückschnappen), Blättern | `.timingCurve(0.32, 0.72, 0, 1, duration: d)` oder `.smooth(duration: d)` |
| `--ease-out-soft` | `(.2, 1.1, .3, 1)` | Feder mit kaum sichtbarem Überschwingen: Loslassen eines Knopfs, `.si`, Tab-Leiste auf, Regler-Daumen | `.timingCurve(0.2, 1.1, 0.3, 1, duration: d)` ≈ `.spring(duration: d, bounce: 0.1)` |
| `--ease-out-expo` | `(.16, 1, .3, 1)` | Farb-/Rahmenübergänge an Knöpfen | `.timingCurve(0.16, 1, 0.3, 1, …)` |
| `--ease-out-back` | `(.34, 1.56, .64, 1)` | Altlast (`.zi`, `nav-icon-active`, `dot-pop`) – kräftiges Überschwingen, sparsam | `.spring(duration: d, bounce: 0.35)` |
| `--ease-out-smooth` | `(.22, .95, .34, 1)` | Court-Karte rein, Score-Pop | `.timingCurve(0.22, 0.95, 0.34, 1, …)` |
| `--ease-in-out` | `(.65, 0, .35, 1)` | Ladebalken einmal durch (`ldNet`) | `.timingCurve(0.65, 0, 0.35, 1, …)` |

Komposit-Paare: `--anim-fast 140 ms smooth`, `--anim-base 220 ms expo`,
`--anim-slow 380 ms expo`, `--anim-spring 320 ms back`,
`--anim-pill 420 ms back`.

**Weitere feste Kurven** im Code:

| Wo | Kurve, Dauer |
|---|---|
| Tab-Kapsel gleitet / schnappt | `(.3, 1.32, .42, 1)` 520 ms → `.spring(duration: 0.52, bounce: 0.3)` |
| Linse folgt dem Finger | `(.2, .8, .3, 1)` 110 ms → `.interactiveSpring(response: 0.11)` |
| Linse wächst (`scale 1.16`) | `(.3, 1.4, .5, 1)` 300 ms |
| Tab-Leiste zu | `(.4, 0, .6, 1)` 280 ms, `scale 1 → .5`, Ursprung 26 pt / Mitte (zum linken Kreis hin) |
| Tab-Leiste auf | `--ease-out-soft` 460 ms (Bar) / 420 ms (Kreis), `scale .5 → 1` |
| Werkzeug-Fach auf | `(.22, 1.08, .36, 1)` 440 ms (Breite) |
| Werkzeug-Fach zu | `(.4, 0, .2, 1)` 280 ms |
| Werkzeuge gestaffelt | Opacity 240 ms, Transform `(.22,1.08,.36,1)` 340 ms, 38 ms je Position |
| Swipe-Karte zurück/Leiste | `(.32, .72, 0, 1)` 380 ms |
| Slot-Walze (Profil-Level) | `(.3, .05, .12, 1)`, erst 1,4 / 1,95 / 2,5 s je Walze, später 1,3 s |
| Netz-Kreis „bestätigt“ (`netPop`) | `(.22, 1.2, .36, 1)` 420 ms: scale .35 → 1.18 → 1, rotate −120° → 8° → 0° |
| Konfetti, Orb | physikalisch, siehe 07 |

### 6.2 Muster

| Muster | Web | SwiftUI |
|---|---|---|
| **Screenwechsel** | Kinder des Screens: `opacity 0 → 1`, `translate 0 8px → 0`, 500 ms `ease-out-quint`; Kind 3 +45 ms, ab Kind 4 +90 ms. Das Foto (`aria-hidden`) bleibt stehen | eigene `Transition`: `.opacity.combined(with: .offset(y: 8))` mit `.timingCurve(0.22,1,0.36,1,duration:0.5)`; Staffelung per `.animation(.…delay(0.045 × i))` auf Kopf/Inhalt/Leiste. Bei `NavigationStack`-Push stattdessen den System-Push lassen und nur den Inhalt einblenden |
| **Gehaltene Tabs** | blenden nur beim **ersten** Besuch ein, danach sofort | System-`TabView`: Tabs bleiben automatisch erhalten, kein Einblenden beim Wechsel |
| **Seite von rechts** (`.push-in`, „Turnier bearbeiten“) | Kinder `opacity 0, x +36 → 0`, 460 ms `ease-ios`, ab Kind 3 +40 ms; erst Fach zu (240 ms), dann Wechsel | `NavigationStack`-Push (Systemanimation entspricht dem) oder `.transition(.move(edge: .trailing).combined(with: .opacity))` |
| **`.fu`** (Karten rein) | `opacity 0, y +14 → 0`, 620 ms `ease-out-quint` | `.transition(.opacity.combined(with: .offset(y: 14)))` |
| **`.fi`** | `opacity 0 → 1`, 340 ms | `.transition(.opacity)` |
| **`.si`** (Dialoge) | `opacity 0, scale .95 → 1`, 420 ms `ease-out-soft` | `.transition(.scale(scale: 0.95).combined(with: .opacity))` |
| **Sheets** (`.slide-up`) | von ganz unten (`translate 0 100%`), 560 ms `ease-ios`; Scrim `fadeIn` 150 ms | System-`.sheet` (Kurve entspricht) |
| **Knopfdruck** | hinein 90 ms auf `scale(.965)`, zurück 420 ms `ease-out-soft`; **kein `filter`**, **kein globales `will-change`** | `ButtonStyle`: `.scaleEffect(isPressed ? 0.965 : 1).animation(isPressed ? .easeOut(duration: 0.09) : .timingCurve(0.2,1.1,0.3,1,duration:0.42), value: isPressed)` |
| Nicht-Knopf antippbar (`.pressable`) | `scale .94` | dito mit 0.94 |
| Disabled | Deckkraft .55 (`theme.js:940`), FABs .5 | `.opacity(0.55)` |
| **Fly-in / Fly-out** (Listen im Assistenten) | rein: `x −56 → 0`, `opacity`, 420 ms `ease-out-quint`. raus: 0–55 % `x → +84, opacity → 0`, 55–100 % Höhe/Margins/Padding → 0, 400 ms `ease-ios`; **erst danach löschen** (`FLY_OUT_MS 400`) | `.transition(.asymmetric(insertion: .offset(x: -56).combined(with: .opacity), removal: .offset(x: 84).combined(with: .opacity)))` in `withAnimation`; SwiftUI schließt die Lücke selbst |
| **Pulse** (Live-Punkt, Wartepunkt) | `opacity 1 ↔ .55, scale 1 ↔ .92`, 1,4 s ease-in-out, endlos | `.phaseAnimator([false,true])` oder `.symbolEffect(.pulse)` |
| **Was-ist-neu-Marke** | Ring `0 → 9 px`, `oGlow .42 → 0`, 2 s, endlos | `phaseAnimator` |

**Regeln aus dem Web, sinngemäß für iOS:**

- Nur Deckkraft und Verschiebung/Skalierung animieren. Kein Blur
  animieren (eine Unschärfe zwingt die Glasfläche dahinter neu zu
  rechnen).
- Endzustände sauber zurücksetzen (im Web `none` statt `translate(0)`,
  weil ein stehengebliebenes Transform das Element zum Bezugsrahmen für
  `fixed` machte). In SwiftUI: keine dauerhaften `.offset` auf
  Containern, in denen etwas am Bildschirm „kleben“ soll.

### 6.3 Reduzierte Bewegung

Web: `prefers-reduced-motion` setzt **alle** Animationen und Transitions
auf 0,01 ms (`theme.js:1413–1420`); zusätzlich zeigen Szenen ein
Standbild, Konfetti startet nicht, `TennisOrb` zeichnet ein Bild, die
Slot-Walze steht sofort, die Deko auf Home bewegt sich nicht, Fly-out
entfällt.

iOS: `@Environment(\.accessibilityReduceMotion) var reduceMotion`; ein
zentraler Helfer

```swift
extension Animation {
  static func ritmo(_ a: Animation, reduce: Bool) -> Animation? { reduce ? nil : a }
}
```

und in jeder Canvas-/TimelineView-Animation ein früher Ausstieg mit
Standbild. Sheets und Navigation bleiben System (das System reduziert
selbst).

### 6.4 Haptik

Web: `buzz(n)` = `navigator.vibrate(n)` (Millisekunden, iOS-Safari
ignoriert es). Auf iOS echte Haptik, Zuordnung nach Bedeutung:

| Web | Anlass | iOS |
|---|---|---|
| `buzz(3)` | Wert ändert sich beim Ziehen (Regler, Zähler, Uhr) | `.sensoryFeedback(.selection, trigger: value)` |
| `buzz(4)` | Tab unter dem Finger wechselt, Auswahl aufheben, Swipe unter Schwelle | `.selection` |
| `buzz(5)` | kleine Wahl (Pille, Gruppe) | `.impact(weight: .light)` |
| `buzz(6)` | Tipp auf Knopf/Karte, Tab gewechselt | `.impact(weight: .light)` |
| `buzz(8)`, `buzz(10)` | Foto gesetzt, Spieler getauscht | `.impact(weight: .medium)` |
| `buzz(12)` | Löschschwelle überschritten / gelöscht | `.impact(weight: .heavy)` bzw. `.warning` |

---

## 7. Icons

### 7.1 Die Linien-Palette `LineIcon` („Haarlinie“)

Quelle: `src/icons.jsx:208–264` (Objekt `LN`, Funktion `LineIcon`).

- **24er-Raster**, `viewBox 0 0 24 24`, **Strich 1,25** (`LINE_SW`),
  `stroke-linecap round`, `stroke-linejoin round`, **nichts gefüllt**
  (außer `dot`).
- **Unter ~19 pt wächst der Strich mit**: `strokeWidth = max(1.25, 24/size)`
  (bei 16 pt also 1,5), sonst fällt er unter einen Gerätepixel und wird
  grau.
- **Aktiv** in der Tab-Leiste: derselbe Glyph mit **1,75** Strich auf der
  hellen Kapsel, nicht gefüllt. Gefüllte Glyphen nur in Knöpfen, deren
  Fläche selbst die Farbe ist (Play/Pause im orangen Kreis).
- Masse kommt vom Glaskreis, nicht vom Glyph.
- Ein neuer Glyph kommt als Eintrag in `LN`, nicht als eigenes SVG.

Datenformat je Eintrag: `d` = Pfade, `c` = Kreise `[cx,cy,r]`,
`r` = Rechtecke `[x,y,w,h,rx]`, `dot` = gefüllte Punkte `[cx,cy,r]`.

**Alle Einträge** (Pfaddaten wörtlich, `icons.jsx:223–251`):

| Name | Verwendung | Daten |
|---|---|---|
| `home` | Tab Home, Home-Knopf der Knopfleiste (20) | d `M4 10.6 12 4l8 6.6V19a1 1 0 0 1-1 1h-4.6v-5.6H9.6V20H5a1 1 0 0 1-1-1z` |
| `profil` | Tab Profil, Avatar-Ersatz | c `[12,8.4,3.6]`; d `M5 20c.8-3.7 3.6-5.6 7-5.6s6.2 1.9 7 5.6` |
| `suche` | Tab Suche | c `[10.8,10.8,6.3]`; d `M15.4 15.4 20 20` |
| `bibel` | Tab Bibel, Bibel-Knopf | d `M12 6.6C10 5.1 7.1 4.6 4 5.1v13.2c3.1-.5 6 0 8 1.5 2-1.5 4.9-2 8-1.5V5.1c-3.1-.5-6 0-8 1.5z`, `M12 6.6v13.2` |
| `match` | Home „Match“, Netz-Kreis der Court-Karte (Tennisball) | c `[12,12,8]`; d `M4.6 9.2c3.6.4 6 3.2 6 6.8 0 1.4-.3 2.7-1 3.8`, `M19.4 14.8c-3.6-.4-6-3.2-6-6.8 0-1.4.3-2.7 1-3.8` |
| `turnier` | Pokal: Home „Turnier“, Endstand-Zeilen (`TrophyIcon`) | d `M8 4h8v5.2a4 4 0 0 1-8 0z`, `M8 5.6H5.6a2.6 2.6 0 0 0 2.8 3.8M16 5.6h2.4a2.6 2.6 0 0 1-2.8 3.8`, `M12 13.2V17M9 20h6M10 17h4` |
| `glocke` | Home-Kopf (RITMO Post) | d `M6 16.2v-5a6 6 0 0 1 12 0v5l1.4 1.9H4.6z`, `M10 20.6a2 2 0 0 0 4 0` |
| `menu` | Home-Kopf (Einstellungen) | d `M5 9h14M5 15h14` |
| `kamera` | Teamfoto wählen | c `[12,13.4,3.6]`; d `M4 8.2h3.4L9 6h6l1.6 2.2H20V19H4z` |
| `timer` | Stoppuhr (Timer-Karte aufgeklappt) | c `[12,13.6,7]`; d `M12 10v3.6l2.6 1.6`, `M9.8 3h4.4M12 3v3.6` |
| `historie` | Runden-Historie | d `M4.6 12a7.4 7.4 0 1 0 2.2-5.3L4.4 9`, `M4.4 4.8V9h4.2`, `M12 8.2V12l2.8 1.8` |
| `teilen` | Teilen (PDF) | d `M12 3.8v11`, `M8.2 7.4 12 3.8l3.8 3.6`, `M8 10.6H6.4a1.4 1.4 0 0 0-1.4 1.4v6.6A1.4 1.4 0 0 0 6.4 20h11.2a1.4 1.4 0 0 0 1.4-1.4V12a1.4 1.4 0 0 0-1.4-1.4H16` |
| `bearbeiten` | Stift (Aufstellung, Anordnung, Schnellstart) | d `M4.6 19.4l1-4.1L15.6 5.3a1.5 1.5 0 0 1 2.1 0l1 1a1.5 1.5 0 0 1 0 2.1l-10 10z`, `M14.2 6.7l3.1 3.1` |
| `papierkorb` | Löschen, Papierkorb | d `M6.6 7.2l.9 11.8a1.2 1.2 0 0 0 1.2 1.1h6.6a1.2 1.2 0 0 0 1.2-1.1l.9-11.8`, `M4.6 7.2h14.8M9.6 7.2V4.8h4.8v2.4M10.6 11v5.4M13.4 11v5.4` |
| `werkzeuge` | Werkzeug-Schalter (dreht 45° offen) | r `[4.5,4.5,6,6,1.8]`, `[13.5,4.5,6,6,1.8]`, `[4.5,13.5,6,6,1.8]`, `[13.5,13.5,6,6,1.8]` |
| `liveTeilen` | Live teilen (orange, solange gespiegelt) | dot `[12,12,1.9]`; d `M8.6 8.6a4.8 4.8 0 0 0 0 6.8M15.4 8.6a4.8 4.8 0 0 1 0 6.8`, `M5.7 5.7a8.9 8.9 0 0 0 0 12.6M18.3 5.7a8.9 8.9 0 0 1 0 12.6` |
| `ansagen` | Ansagen (Lautsprecher) | d `M4.4 10.2v3.6a1 1 0 0 0 1 1h2.2l7.8 4.2V5L7.6 9.2H5.4a1 1 0 0 0-1 1z`, `M18.2 9.4a3.6 3.6 0 0 1 0 5.2` |
| `kalender` | Event: Kalenderdatei | r `[4,5.4,16,14.6,2.4]`; d `M4 10h16M8.4 3.4v4M15.6 3.4v4` |
| `route` | Event: Route | d `M12 21s-6.4-5.5-6.4-10.8a6.4 6.4 0 0 1 12.8 0C18.4 15.5 12 21 12 21z`; c `[12,10.2,2.3]` |
| `start` | Play (Umriss) | d `M8.2 5.6v12.8l10.2-6.4z` |
| `pause` | Pause (Umriss) | d `M9 5.6v12.8M15 5.6v12.8` |
| `zurueck` | Zurück/Rückgängig | d `M9 6.6 4.6 11 9 15.4`, `M4.6 11h9.6a4.6 4.6 0 0 1 0 9.2H12` |
| `regler` | Einstellungen-Regler | d `M4 7h9M17.4 7H20M4 17h2.6M11 17h9`; c `[15.2,7,2.2]`, `[8.8,17,2.2]` |
| `scan` | Aus Screenshot (`ScanGlyph`, orange) | d `M4 8.4V5.6A1.6 1.6 0 0 1 5.6 4h2.8M15.6 4h2.8A1.6 1.6 0 0 1 20 5.6v2.8M20 15.6v2.8a1.6 1.6 0 0 1-1.6 1.6h-2.8M8.4 20H5.6A1.6 1.6 0 0 1 4 18.4v-2.8`, `M8 9.6h8M8 12h8M8 14.4h5` |
| `spieler` | Spieler-Schnellzugriff (`PeopleIcon`) | c `[9,8.6,3.2]`; d `M3.4 19.4c.7-3.3 3-5 5.6-5s4.9 1.7 5.6 5`, `M15.2 5.6a3.2 3.2 0 0 1 0 6.1M17.4 14.6c1.6.6 2.8 2.2 3.2 4.8` |
| `plus` | Hinzufügen | d `M12 5v14M5 12h14` |
| `karte` | Platzkarte (Mitte der Knopfleiste) | d `M4 6.6 9 4.8l6 1.8 5-1.8v12.6l-5 1.8-6-1.8-5 1.8z`, `M9 4.8v12.6`, `M15 6.6v12.6` |

Die alten Komponentennamen zeichnen alle über `LineIcon`:
`HomeIcon`→home, `ProfilTabIcon`→profil, `SucheTabIcon`/`SearchIcon`→suche,
`BibelTabIcon`→bibel, `TrophyIcon`→turnier, `BellIcon`→glocke,
`MenuIcon`→menu, `PersonGlyph`→profil, `EditIcon`→bearbeiten,
`TrashIcon`→papierkorb, `ToolsIcon`→werkzeuge, `SpeakerIcon`→ansagen,
`StopwatchIcon`→timer, `PeopleIcon`→spieler, `ShareIcon`→teilen,
`HistoryIcon`→historie, `ScanGlyph`→scan, `HomeBallGlyph`→match,
`HomeCalGlyph`→kalender, `HomeMapGlyph`→route, `BookIcon`→bibel.

**Umsetzung auf iOS:** eine `Shape`-Familie, die die SVG-Pfaddaten zur
Laufzeit parst (kleiner Parser für `M L H V C S Q A Z` relativ/absolut)
**oder** die Pfade einmalig als SF-Symbol-kompatible SVGs exportieren
(„Custom Symbol“ in der SF-Symbols-App mit Strich-Varianten) und in den
Asset Catalog legen. Empfehlung: **Swift-Shape mit Parser**, weil die
Strichstärke von der Größe abhängt (`max(1.25, 24/size)`) und aktiv 1.75
wird – das kann ein Custom Symbol nur über Gewichtsstufen. Vorlage:

```swift
struct LineIcon: View {
  let name: LN; var size: CGFloat = 22; var color: Color = .ritmo.t1; var stroke: CGFloat? = nil
  var body: some View {
    let w = stroke ?? max(1.25, 24 / size)
    Canvas { ctx, s in
      let k = s.width / 24; ctx.scaleBy(x: k, y: k)
      let style = StrokeStyle(lineWidth: w, lineCap: .round, lineJoin: .round)
      for p in name.paths { ctx.stroke(p, with: .color(color), style: style) }
      for d in name.dots  { ctx.fill(Path(ellipseIn: d), with: .color(color)) }
    }
    .frame(width: size, height: size)
    .accessibilityHidden(true)
  }
}
```

(`w` ist im 24er-Koordinatensystem gemeint, genau wie im SVG; durch die
Skalierung des Kontexts stimmt die sichtbare Breite.)

### 7.2 SF Symbols – nur wo es keine eigene Zeichnung gibt

Eigene Zeichnungen haben immer Vorrang. SF Symbols nur für reine
System-Glyphen, die im Web als Zeichen oder Ad-hoc-SVG stehen:

| Web | SF Symbol |
|---|---|
| `›` am Knopfende, `ChevronRightIcon` | `chevron.right` (Gewicht `.regular`, Größe 16–20) |
| `×` / `✕` Schließen | `xmark` |
| `✓` in Plaketten/Netz | `checkmark` (Gewicht `.heavy` für „✓ FERTIG“) |
| `…` (Swipe „mehr“) | `ellipsis` |
| `↗` (Swipe „Teilen“) | `square.and.arrow.up` – oder LineIcon `teilen` (bevorzugt) |
| `RefreshGlyph` (Timer neu, `App.jsx:2428`) | `arrow.clockwise` |
| `PlayGlyph`/`PauseGlyph` gefüllt im orangen Kreis (`App.jsx:7280–7295`) | `play.fill` / `pause.fill` |
| `PauseIcon` (zwei Balken, gefüllt, `icons.jsx:578`) | eigene Shape behalten (Radius 1,6 der Balken) oder `pause.fill` |
| `MedalIcon` | eigene Zeichnung behalten |
| Google/Apple bei Login | `GoogleGlyph` als Asset (Markenfarben), Apple: `apple.logo` bzw. „Sign in with Apple“-Button |
| QR-Scanner-Rahmen | `qrcode.viewfinder` |
| ♀ / ♂ in `GroupBtn` | Textzeichen „♀“/„♂“ (wie im Web), kein Symbol |
| ♛ beim King-Court-Picker | Textzeichen „♛“ |

### 7.3 `PadelRacketIcon` – der eine Schläger

Quelle `icons.jsx:105–171`. Live-Tab, Eyebrow über Matches,
Schläger-Kapitel. Ersetzt drei frühere Schläger (darunter einen
Tennisschläger mit Ellipse und Saitenkreuz).

- `viewBox 0 0 18 28` (**hochkant 18:28**); `size` ist immer die
  **Höhe**, Breite = `round(size × 18/28)`. Mit quadratischer Box wird
  der Griff zum Stummel und der Glyph zur Glühbirne.
- **Kontur** (`RACKET_OUTLINE`, `icons.jsx:122`):
  `M2.812 15.106A8 8 0 1 1 15.188 15.106C14.518 18.141 11.971 19.633 11.886 20.954L11.05 25.6Q11.05 26.8 9.85 26.8L8.15 26.8Q6.95 26.8 6.95 25.6L6.114 20.954C6.029 19.633 3.482 18.141 2.812 15.106Z`
- **Herz** (Durchbruch, unten spitz – oben spitz las sich als Bleistift,
  durchhängend als Mund mit Zunge), `RACKET_HEART`, `icons.jsx:123`:
  `M4.482 14.785C4.812 16.949 7.171 18.167 7.786 20.646L10.214 20.646C10.829 18.167 13.188 16.949 13.518 14.785Q9 15.385 4.482 14.785Z`
- Gerechnet, nicht gemalt: Kopf = Kreis r 8 um (9|9); Streben =
  Parallelkurven einer Bézier-Mittellinie im Abstand 1,7, je Kante auf
  eine Kubische gefittet (max. Abweichung 0,025).
- **Lochbild nach Größe** (`RACKET_HOLE_ROWS`, Reihen `[y, Anzahl]`,
  Lochabstand `gap`, Radius `r`, x-Mitte 9):
  - `fein` (≥ 30 pt): `[5.2,3] [8.4,4] [11.6,3]`, gap 3.05, r 0.78
  - `mittel` (20–29): `[5.9,2] [9,3] [11.8,2]`, gap 3.3, r 0.76
  - `klein` (< 20): `[6.5,2] [9.4,1] [12.3,2]`, gap 4.0, r 0.95 (Würfelbild)
  - Loch-x: `9 − (n−1)·gap/2 + i·gap`.
- Umriss: Strich 1,4, `linejoin round`, Löcher gefüllt in derselben Farbe.
- **Aktiv** (Tab gewählt): Fläche gefüllt, Strich 0, Herz **und** Löcher
  per `evenodd` **ausgestanzt** – nicht in Hintergrundfarbe übermalt (der
  Grund ist ein Verlauf/Foto, übermalte Löcher wären Flecken). In
  SwiftUI: `Path` aus allen Teilpfaden, `.fill(style: FillStyle(eoFill: true))`.
- Prüfen im Satz: 22 pt in der Tab-Leiste und 150 pt nebeneinander.

### 7.4 `TournamentModeIcon` – sieben Modus-Glyphen

Quelle `icons.jsx:990–1160`. Rechts oben auf den Format-Kacheln im
Assistenten (statt eines Hakens; die Auswahl trägt
`aria-pressed`). **Grammatik: SCHLÄGER (oder PAAR) + genau EIN Zeichen
darüber = MODUS.** Farbe `active ? o : t3`, keine weiteren Farben.

- Schlägerkopf als **Tropfen** (Kreis mit Stiel liest sich als Ball/Lupe):
  `TM_HEAD = M12 3.4c2.9 0 4.4 2.5 4.4 5.5 0 2.6-1.3 4.5-2.8 5.3h-3.2c-1.5-.8-2.8-2.7-2.8-5.3 0-3 1.5-5.5 4.4-5.5Z`,
  Griff `TM_GRIP = M12 14.2V19.2`. Strich Kontur 1.7 (`TM_SW`), Griff 2.1
  (`TM_HW`).
- `TmRacket(cx,cy,k,rot,fill)`: verschoben um `(cx−12k, cy−9k)`,
  skaliert `k`, **Strich gegengerechnet** (`TM_SW/k`), optional gedreht.
- `TmPair`: zwei Schläger `k .58`, `dx 3.2`, `cy 10.6` (Team-Formate:
  `k .6`, `dx 3.3`, `cy 14.4`).
- Zeichen je Modus:
  - **americano**: Schläger (12|13.9, k .74) + Cowboyhut: Krempe
    `M4.2 6.2c1.7 1.3 4.5 2 7.8 2s6.1-.7 7.8-2c-.7 1.9-3.9 3.2-7.8 3.2s-7.1-1.3-7.8-3.2Z`,
    Krone `M9.3 6.9V4c0-1.4 1.2-2.3 2.7-2.3s2.7.9 2.7 2.3v2.9`
  - **mexicano**: Schläger (12|14.1, k .74) + Sonne: Kreis (12|5.4) r 2,
    Strahlen r 3 → 4.5 bei 0°, 45°, 90°, 135°, 225°, 270°, 315° (180°
    fehlt, zeigte in den Kopf)
  - **teamamericano**: Paar + Kreispfeil `M13.42 2.5a3.4 3.4 0 1 1-2.84 0`,
    Spitze `M12.55 1.8 13.55 2.5 12.85 3.4`
  - **teammexicano**: Paar + `M10.2 9V3.1M13.8 3.1v5.9` mit V-Spitzen
    oben links (10.2|2.8) und unten rechts (13.8|9.3), Länge 2.1
  - **mixicano**: zwei Schläger k .78 bei (8.2|11.3) rot +24° **gefüllt**
    und (15.8|11.3) rot −24° leer; sie überlappen bewusst nicht
  - **kingofcourt**: Schläger (12|14.1, k .74) + Krone als Kontur
    `M7.2 8.9V4.3l2.7 2.1L12 3.1l2.1 3.3 2.7-2.1v4.6z`
  - **knockout**: Baum `M2.3 5.4h3.9M2.3 9h3.9M6.2 5.4V9M6.2 7.2h3.2M2.3 15h3.9M2.3 18.6h3.9M6.2 15v3.6M6.2 16.8h3.2M9.4 7.2v9.6M9.4 12h3.1` + Schläger (16.6|12, k .58)
- Fallstricke (alle einmal passiert): **nichts umschließt etwas anderes**
  (Ring um zwei Köpfe = Eule; Strahlenkranz am Kopf = Glühbirne);
  Pfeilspitzen als offenes V, nie gefülltes Dreieck; Team-Americano und
  Team-Mexicano unterscheiden sich **nur** im Zeichen. Prüfen im Satz,
  nicht einzeln.
- iOS: als `Shape`/`Canvas` mit denselben Transformationen.
  `.accessibilityHidden(true)` (der Modusname steht daneben).

### 7.5 `LoadBar` und `NetStrip` – das Tennisnetz

Quelle `icons.jsx:475–537`. **Ein** Ladebalken für die ganze App
(Splash, Screenshot-Scan, Warten auf die Session; `BallSpinner` ist nur
noch ein Alias).

- Breite `W = round(w × 0.95)` (`NET_K`, 5 % schmaler als der Schriftzug
  darüber), Skalierung `k = w/226 × 0.95`; Netzhöhe `round(22k)`, Band
  und Pfosten `max(2, round(3k))`, Masche `max(5, round(7k))`. Bei
  w = 226: Netz 21, Band 3, Masche 7.
- Aufbau: Pfosten links (Breite = Band, Höhe = Netz + 2 × Band, Radius =
  Band, `t1`), Netz mit weißem **Band oben** (`border-top`), Pfosten rechts.
- Maschen: zwei gekreuzte Linienmuster (1 pt Linie alle `cell` pt,
  waagerecht und senkrecht) in `t1`; Grundlage Deckkraft .14, helle Lage
  Deckkraft .85 mit Maske `links 45 % → rechts 100 %` (nach rechts
  heller).
- Füllen per **Clip** der hellen Lage, nicht per Breite (die Maschen
  stehen still statt mitzuwandern):
  - `pct` (0…1): `inset(0 (1−pct)·100% 0 0)`, Übergang .3 s ease
  - `dur` (ms): einmal durch, `(.65,0,.35,1)` (Splash: `SPL_MS` 8400)
  - nichts: unbestimmt, `ldNetRun` 1,6 s `(.45,0,.55,1)` endlos:
    von links auf, dann nach rechts weg
- `role="progressbar"`, `aria-valuenow` = `pct·100`.
- **`NetStrip`**: dasselbe Netz ohne Stand, volle Breite, Höhe 18, Band 3,
  Pfosten 3 × 24, Masche 7, Deckkraft .6 mit Maske `.45 → 1 → .45`;
  Trenner zwischen den beiden Punkte-Reglern der Court-Karte.
- iOS: `Canvas` mit zwei Strichgittern; helle Lage per
  `.mask(alignment: .leading) { Rectangle().frame(width: W·pct) }`;
  Barrierefreiheit `ProgressView(value:)` unsichtbar darunter oder
  `.accessibilityValue("\(Int(pct*100)) Prozent")`.

### 7.6 Weitere eigene Zeichnungen (Pfaddaten in `src/icons.jsx`)

| Komponente | Zeile | Inhalt |
|---|---|---|
| `CourtsIcon` | 1174 | Court von oben 20 × 10 m, Strich 1.8 |
| `ClockIcon` | 1162 | Uhr, Strich 1.8 |
| `CourtGlyph` (App.jsx) | `App.jsx:8496` | Court-Grundriss für Platzkarte, Aufschlaglinien bei 3,05 / 16,95 (= 6,95 m vom Netz) |
| `JoinIcon` | 198 | Person mit Pfeil |
| `ArchetypeGlyph` | 746 | sechs Spielstil-Sigillen (animiert) |
| `MedalIcon` | 819 | Medaille Rang 1–3 |
| `AppStoreLine`, `PlayStoreGlyph` | 559, 566 | Store-Zeichen der Beta-Landing (einfarbig, `currentColor`) |
| `GoogleGlyph`, `AppleGlyph` | 540, 548 | Login-Konturpillen |
| `ViewSwitchIcon` (App.jsx) | `App.jsx:13608` | Ansicht Courts ↔ Tabelle |
| `HomeDeco` (App.jsx) | `App.jsx:4788` | Punktmuster hinter den Home-Überschriften (Weiß 30 %) |
| `WinModeDeco` (App.jsx) | `App.jsx:8808` | Punktmatrix „21“ bzw. Haken aus drei Knoten (Weiß 26 %, gewählt 42 %) |

Alle als Swift-Shapes nachbauen (gleiche Koordinaten), nicht als PNG.

---

## 8. Brand-Assets (`public/assets/`)

Für den Asset Catalog. Fotos als „Image Set“ (1× reicht, sie sind groß
genug; JPEG behalten), PNG-Logos ebenso, SVG-Strichzeichnungen als
„Vector Data / Preserve Vector Data“ mit „Render As: Template Image“.

| Datei | Maße | Verwendung | iOS |
|---|---|---|---|
| `home-bg.jpg` | Foto | **Hintergrund fast aller Screens** (`PhotoBackdrop`), Cover-Motiv, Splash bei „Skip Intro“ | `home-bg` |
| `ritmo-lettering.png` | 720 × 120 | **Schriftzug** in jedem Kopf (Breite 150), Splash, Start-Vorhang, PDF | `ritmo-lettering` |
| `splash-intro.mp4` | 720p H.264, ohne Ton, 8,4 s, 0,7 MB | Intro-Video des Splash | `AVPlayer`, Bundle-Resource |
| `splash-intro-poster.jpg` | Standbild | Poster des Videos, Cover-Motiv | `splash-intro-poster` |
| `journeyhero.jpeg` | Foto | Journey-Landing, Cover-Motiv | |
| `regelwerkhero.jpeg` | Foto | Regelwerk-Landing, Cover-Motiv | |
| `chicochica.jpeg`, `toro.jpeg`, `individuoso.jpeg`, `muro.jpeg`, `fantasma.jpeg`, `motor.jpeg` | 7:5, < 300 kB | Spielstil-Poster (`STYLE_IMAGES`, padelStyles.js); Hysterica hat **kein** Poster (Karton in Posterfarbe mit Zeichen) | |
| `rackets/rund.svg`, `tropfen.svg`, `diamant.svg` | Seitenverhältnis 384/676, 372/676, 382/676 | Schlägerformen (Journey → Schläger, `SceneRacket`). Gefüllte Konturen, schwarz auf transparent; im Web als `<img>` mit `invert(1)`, **nicht** als Maske (stand auf dem iPhone gestaucht) | Template-SVG, `.foregroundStyle(.white)`, feste Höhe, Breite = Höhe × Verhältnis |
| `shots/bandeja.svg`, `drive-vorhand.svg`, `drive-rueckhand.svg`, `globo.svg`, `smash.svg`, `vibora.svg`, `volea-vorhand.svg`, `volea-rueckhand.svg` | Strich | Schlagarten (Journey). Achtung: Die gelieferten `lop.svg`/`vibora.svg` waren vertauscht und sind korrigiert; wer neue liefert, prüft das **Bild**, nicht den Namen | Template-SVG in `t1`; Einzeichnen von links per Maske beim ersten Sichtkontakt |
| `whatsnew/court-play.jpg`, `court-setup.jpg`, `qs-home.jpg`, `qs-sheet.jpg` | je < 100 kB | Folien des Update-Newsletters | auf iOS durch echte iOS-Screenshots ersetzen |
| `sounds/ritmo-timer.mp3`, `dramatic-timer.mp3` | | Zwei Timer-Töne (`RINGS`, audio.js); übrige Töne synthetisch | `Resources/Sounds/` |
| `icon-180.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | | PWA-Icons, generiert aus `ritmohigh.png` (`tools/make-icons.py`), schwarz, **ohne Alpha** (iOS legt Transparenz auf Weiß, der weiße Schriftzug verschwand) | App-Icon 1024 × 1024 neu aus `ritmohigh.png` auf `#000` erzeugen, ohne Alpha |
| `ritmohigh.png` / `ritmohighdark.png` | 900 × 900 | Logo hochkant (weiß+gold / dunkel), `RitmoSplashLogo`; Quelle des App-Icons | |
| `ritmowide.png` / `ritmowidedark.png` | 869 × 426 | Logo quer, `RitmoWordmark` (Altlast) | optional |
| `Padel-Rackeet-white.png` / `-blue.png` | 104 × 104 | alter Live-Tab (`LiveIcon`) – **ersetzt** durch `PadelRacketIcon` | nicht übernehmen |
| `singlematchicon-white/black.png`, `bestofthreeicon-white/black.png` | 104 × 104 | Modus-Logos Single Match | nur falls der Screen sie noch zeigt |
| `padelracket.png` | 1280 × 1600 | Funky-Theme (Altlast) | nicht übernehmen |
| `public/favicon.svg` | | schwarzer Kreis, oranges „R“ | entfällt |

---

## 9. Checkliste für Phase 0 (Vorschau-Katalog)

Ein `#Preview` „DesignSystem“ mit: `PhotoBackdrop(dim: 0)` darunter;
Ressort „TURNIER“ (Centauri 11, ls 3, orange) → Titel „Die Anlage.“ in
`HEAD_SERIF` 38 → orange Haarlinie → kursiver Standfirst 15; eine
`GlassCard` mit Kartentitel (Times 21) und Unterzeile (Space Grotesk 13,
t2); vier runde Knöpfe in Gelb/Blau/Orange/Rot mit schwarzer bzw. weißer
Tinte (58 pt, wie im Beenden-Sheet); ein Liquid-Glass-Kreis 54 pt mit
LineIcon `home`; Zahlenreihe „0123456789“ in Space Grotesk 300 / 46
tabular; `LoadBar(pct: 0.6, w: 226)`. Bei 390 × 844 im Simulator mit
dem Web-Screenshot vergleichen.
